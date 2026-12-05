/**
 * Painel flutuante de exploração: ruído, passagem do tempo e encontro aleatório.
 * Janela arrastável (pelo cabeçalho com a ilustração) e fechável por qualquer usuário;
 * a posição fica salva por cliente.
 */
import { MODULE_ID, CFG, L, caminho } from "./modulo.js";
import * as R from "./regras.js";
import { lerEstado, podeAlterar, pedir, rolarEncontro } from "./estado.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/** Formas dos dados (viewBox 0 0 48 48); o número é desenhado no template. */
const FORMAS = {
	8: {
		contorno: "M24 3 L44 24 L24 45 L4 24 Z",
		linhas: "M24 3 L10 31 L38 31 Z M10 31 L24 45 M38 31 L24 45 M10 31 L4 24 M38 31 L44 24",
		texto: { x: 24, y: 27 }
	},
	6: {
		contorno: "M9 6 H39 Q42 6 42 9 V39 Q42 42 39 42 H9 Q6 42 6 39 V9 Q6 6 9 6 Z",
		linhas: "",
		texto: { x: 24, y: 25 }
	},
	4: {
		contorno: "M24 4 L44 41 L4 41 Z",
		linhas: "",
		texto: { x: 24, y: 31 }
	},
	3: {
		// triângulo de Reuleaux
		contorno: "M24 5 A38 38 0 0 1 43 38 A38 38 0 0 1 5 38 A38 38 0 0 1 24 5 Z",
		linhas: "",
		texto: { x: 24, y: 29 }
	}
};

const dois = (n) => String(n).padStart(2, "0");

export class PainelExploracao extends HandlebarsApplicationMixin(ApplicationV2) {
	static #atual = null;

	static DEFAULT_OPTIONS = {
		id: "t20em-painel",
		classes: ["t20em"],
		tag: "section",
		window: {
			title: "T20EM.Titulo",
			icon: "fa-solid fa-dungeon",
			resizable: false,
			minimizable: false
		},
		position: { width: 380, height: "auto" },
		actions: {
			ruido: PainelExploracao.#aoRuido,
			segmento: PainelExploracao.#aoSegmento,
			avancar: PainelExploracao.#aoAvancar,
			voltar: PainelExploracao.#aoVoltar,
			reiniciar: PainelExploracao.#aoReiniciar,
			rolar: PainelExploracao.#aoRolar
		}
	};

	static PARTS = {
		painel: { template: caminho("templates/painel.hbs") }
	};

	static get atual() {
		return this.#atual;
	}

	static abrir() {
		this.#atual ??= new PainelExploracao();
		return this.#atual.render({ force: true });
	}

	static async fechar() {
		if (this.#atual?.rendered) await this.#atual.close();
	}

	static alternar() {
		return this.#atual?.rendered ? this.fechar() : this.abrir();
	}

	static atualizar() {
		if (this.#atual?.rendered) this.#atual.render();
	}

	constructor(options = {}) {
		const salva = game.settings.get(MODULE_ID, CFG.posicao) ?? {};
		const position = {};
		if (Number.isFinite(salva.left)) position.left = Math.min(Math.max(0, salva.left), window.innerWidth - 200);
		if (Number.isFinite(salva.top)) position.top = Math.min(Math.max(0, salva.top), window.innerHeight - 120);
		super(foundry.utils.mergeObject({ position }, options));
		this.ruidoAnterior = null;
	}

	async _prepareContext() {
		const estado = lerEstado();
		const atual = R.nivel(estado.ruido);
		const pode = podeAlterar();
		const forma = FORMAS[atual.dado];
		const ultima = estado.ultima;

		return {
			imagem: caminho("assets/masmorra.jpg"),
			pode,
			isGM: game.user.isGM,
			ruido: {
				id: atual.id,
				nome: L(`Niveis.${atual.id}.Nome`),
				descricao: L(`Niveis.${atual.id}.Descricao`),
				dado: atual.dado,
				mudou: this.ruidoAnterior !== null && this.ruidoAnterior !== atual.id
			},
			niveis: R.NIVEIS.map((n) => ({
				id: n.id,
				nome: L(`Niveis.${n.id}.Nome`),
				dado: n.dado,
				ativo: n.id === atual.id
			})),
			tempo: {
				cena: dois(estado.cena),
				segmentos: dois(estado.segmentos),
				total: dois(R.SEGMENTOS_POR_CENA),
				restantes: R.SEGMENTOS_POR_CENA - estado.segmentos,
				trilha: Array.from({ length: R.SEGMENTOS_POR_CENA }, (_, i) => ({
					indice: i + 1,
					rotulo: dois(i + 1),
					cheio: i < estado.segmentos,
					atual: i === estado.segmentos - 1
				}))
			},
			acoes: [
				{ chave: "curta", n: R.ACOES.curta },
				{ chave: "longa", n: R.ACOES.longa },
				{ chave: "muitoLonga", n: R.ACOES.muitoLonga }
			].map((a) => ({ ...a, rotulo: L(`Tempo.Acoes.${a.chave}`), dica: L(`Tempo.Acoes.${a.chave}Dica`) })),
			dado: { ...forma, numero: atual.dado },
			ultima: ultima
				? {
						texto: L(ultima.encontro ? "Encontro.UltimaSim" : "Encontro.UltimaNao", {
							total: ultima.total,
							dado: ultima.dado,
							usuario: ultima.usuario ?? "—"
						}),
						encontro: ultima.encontro
					}
				: null
		};
	}

	_onRender(context, options) {
		super._onRender?.(context, options);
		this.ruidoAnterior = context.ruido.id;
	}

	setPosition(position) {
		const pos = super.setPosition(position);
		if (this.rendered) this.#salvarPosicao();
		return pos;
	}

	#salvarPosicao = foundry.utils.debounce(() => {
		const { left, top } = this.position;
		game.settings.set(MODULE_ID, CFG.posicao, { left, top });
	}, 300);

	async close(options) {
		if (this === PainelExploracao.#atual) PainelExploracao.#atual = null;
		return super.close(options);
	}

	/* ---------------- Ações ---------------- */

	static #aoRuido(_ev, alvo) {
		if (!podeAlterar()) return;
		pedir("ruido", { nivel: alvo.dataset.nivel });
	}

	static #aoSegmento(_ev, alvo) {
		if (!podeAlterar()) return;
		pedir("tempo", { tipo: "definir", n: Number(alvo.dataset.indice) });
	}

	static #aoAvancar(_ev, alvo) {
		if (!podeAlterar()) return;
		pedir("tempo", { tipo: "avancar", n: Number(alvo.dataset.n) });
	}

	static #aoVoltar() {
		if (!podeAlterar()) return;
		pedir("tempo", { tipo: "voltar" });
	}

	static async #aoReiniciar() {
		if (!game.user.isGM) return;
		const ok = await foundry.applications.api.DialogV2.confirm({
			window: { title: L("Tempo.Reiniciar") },
			content: `<p>${L("Tempo.ReiniciarConfirma")}</p>`
		});
		if (ok) pedir("tempo", { tipo: "reiniciar" });
	}

	static async #aoRolar(_ev, alvo) {
		alvo.disabled = true;
		this.element.querySelector(".t20em-dado")?.classList.add("rolando");
		try {
			await rolarEncontro();
		} finally {
			alvo.disabled = false;
		}
	}
}
