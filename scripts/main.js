/**
 * T20 — Exploração de Masmorras
 *
 * Regras opcionais de exploração (Tormenta20, cap. 4): ruído do grupo e dado de encontro,
 * passagem do tempo em segmentos/cenas e rolagem de encontro aleatório, num painel
 * flutuante. O mestre mostra ou oculta o painel para todos pelos controles da cena.
 */
import { MODULE_ID, L, log } from "./modulo.js";
import {
	registrarConfiguracoes, registrarSocket, exibido, definirExibido, rolarEncontro, lerEstado,
	HOOK_ESTADO, HOOK_EXIBIDO
} from "./estado.js";
import { PainelExploracao } from "./painel.js";

/* ---------------- Botões nos controles da cena (barra da esquerda) ---------------- */

function adicionarControles(controls) {
	const mestre = game.user.isGM;
	const ferramentas = {
		"t20em-painel": {
			name: "t20em-painel",
			title: L("Controles.Painel"),
			icon: "fa-solid fa-dungeon",
			button: true,
			visible: mestre || exibido(),
			onChange: () => PainelExploracao.alternar()
		},
		"t20em-exibir": {
			name: "t20em-exibir",
			title: L("Controles.Exibir"),
			icon: "fa-solid fa-eye",
			toggle: true,
			active: exibido(),
			visible: mestre,
			onChange: (_ev, ativo) => definirExibido(ativo ?? !exibido())
		}
	};

	if (Array.isArray(controls)) {
		// v12
		const tokens = controls.find((c) => c.name === "token");
		for (const f of Object.values(ferramentas)) {
			const { onChange, ...resto } = f;
			tokens?.tools.push({ ...resto, onClick: (ativo) => onChange(null, ativo) });
		}
		return;
	}
	// v13+
	const tokens = controls.tokens;
	if (!tokens) return;
	let ordem = Object.keys(tokens.tools).length;
	for (const [chave, f] of Object.entries(ferramentas)) tokens.tools[chave] = { ...f, order: ++ordem };
}

function redesenharControles() {
	if (!ui.controls?.rendered) return;
	try {
		ui.controls.render({ reset: true });
	} catch {
		ui.controls.render();
	}
}

/** Abre ou fecha o painel conforme a exibição para todos. */
function sincronizarExibicao(valor = exibido()) {
	if (valor) PainelExploracao.abrir();
	else if (!game.user.isGM) PainelExploracao.fechar();
}

/** Avisa os jogadores quando o mestre libera a rolagem de encontro. */
let estavaLiberada = null;
function avisarLiberacao(estado) {
	const agora = !!estado?.liberada;
	if (agora && estavaLiberada === false && !game.user.isGM) ui.notifications.info(L("Encontro.AvisoLiberada"));
	estavaLiberada = agora;
}

/* ---------------- Hooks ---------------- */

Hooks.once("init", () => {
	registrarConfiguracoes();
	Hooks.on("getSceneControlButtons", adicionarControles);
	Hooks.on(HOOK_ESTADO, (estado) => {
		PainelExploracao.atualizar();
		avisarLiberacao(estado);
	});
	Hooks.on(HOOK_EXIBIDO, (valor) => {
		sincronizarExibicao(valor);
		redesenharControles();
	});
	log("inicializado");
});

Hooks.once("ready", () => {
	if (game.system.id !== "tormenta20") ui.notifications.warn(L("SistemaIncompativel"));
	registrarSocket();
	game.modules.get(MODULE_ID).api = {
		abrir: () => PainelExploracao.abrir(),
		fechar: () => PainelExploracao.fechar(),
		mostrarParaTodos: () => definirExibido(true),
		ocultarParaTodos: () => definirExibido(false),
		rolarEncontro,
		estado: lerEstado
	};
	estavaLiberada = lerEstado().liberada;
	sincronizarExibicao();
	log("pronto");
});
