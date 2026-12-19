/**
 * Estado compartilhado da exploração (configuração de mundo) e pedidos ao mestre.
 *
 * Só o mestre grava configurações de mundo: jogadores enviam pedidos pelo socket e o
 * mestre ativo os executa (o mestre executa direto, sem socket).
 */
import { MODULE_ID, SOCKET, CFG, L, log } from "./modulo.js";
import * as R from "./regras.js";

export const HOOK_ESTADO = "t20emEstado";
export const HOOK_EXIBIDO = "t20emExibido";

/* ---------------- Configurações ---------------- */

export function registrarConfiguracoes() {
	game.settings.register(MODULE_ID, CFG.estado, {
		scope: "world",
		config: false,
		type: Object,
		default: R.estadoInicial(),
		onChange: () => Hooks.callAll(HOOK_ESTADO, lerEstado())
	});
	game.settings.register(MODULE_ID, CFG.exibido, {
		scope: "world",
		config: false,
		type: Boolean,
		default: false,
		onChange: (valor) => Hooks.callAll(HOOK_EXIBIDO, valor)
	});
	game.settings.register(MODULE_ID, CFG.jogadoresAlteram, {
		name: "T20EM.Config.JogadoresAlteram",
		hint: "T20EM.Config.JogadoresAlteramDica",
		scope: "world",
		config: true,
		type: Boolean,
		default: false,
		onChange: () => Hooks.callAll(HOOK_ESTADO, lerEstado())
	});
	game.settings.register(MODULE_ID, CFG.voltarAoPadrao, {
		name: "T20EM.Config.VoltarAoPadrao",
		hint: "T20EM.Config.VoltarAoPadraoDica",
		scope: "world",
		config: true,
		type: Boolean,
		default: true
	});
	game.settings.register(MODULE_ID, CFG.modo, {
		scope: "client",
		config: false,
		type: String,
		default: "completo"
	});
	game.settings.register(MODULE_ID, CFG.posicao, {
		scope: "client",
		config: false,
		type: Object,
		default: {}
	});
}

export const lerEstado = () => R.normalizar(game.settings.get(MODULE_ID, CFG.estado));
export const exibido = () => !!game.settings.get(MODULE_ID, CFG.exibido);
export const podeAlterar = (usuario = game.user) => usuario.isGM || !!game.settings.get(MODULE_ID, CFG.jogadoresAlteram);

async function gravar(estado) {
	await game.settings.set(MODULE_ID, CFG.estado, R.normalizar(estado));
}

/** Mestre: libera (ou bloqueia) a rolagem de encontro para os jogadores. */
export async function liberarRolagem(valor) {
	if (!game.user.isGM) return;
	await pedir("liberar", { valor: !!valor });
}

/** Mestre: mostra ou oculta o painel para todos. */
export async function definirExibido(valor) {
	if (!game.user.isGM) return;
	await game.settings.set(MODULE_ID, CFG.exibido, !!valor);
}

/* ---------------- Tratadores (executados pelo mestre ativo) ---------------- */

const tratadores = {
	async ruido({ nivel }, usuario) {
		if (!podeAlterar(usuario)) return;
		await gravar(R.definirRuido(lerEstado(), nivel));
	},

	async tempo({ tipo, n }, usuario) {
		if (!podeAlterar(usuario)) return;
		const atual = lerEstado();
		let resultado;
		if (tipo === "avancar") resultado = R.avancar(atual, n);
		else if (tipo === "definir") resultado = R.definirSegmentos(atual, n);
		else if (tipo === "voltar") resultado = { estado: R.voltar(atual), cenasConcluidas: 0 };
		else if (tipo === "reiniciar" && usuario.isGM) resultado = { estado: { ...R.estadoInicial(), ruido: atual.ruido }, cenasConcluidas: 0 };
		else return;
		await gravar(resultado.estado);
		if (resultado.cenasConcluidas > 0) await anunciarCena(resultado.estado.cena, resultado.cenasConcluidas);
	},

	/** Jogador pede a vez de rolar: só o primeiro com a rolagem liberada leva. */
	async pedirVez(_dados, usuario) {
		const { estado, ok } = R.concederVez(lerEstado(), usuario.id);
		if (ok) await gravar(estado);
		return { ok };
	},

	async rolagem({ total, dado, ruido }, usuario) {
		// só conta a rolagem de quem recebeu a vez (ou do mestre)
		if (!R.podeRegistrar(lerEstado(), usuario.id, usuario.isGM)) return;
		const voltarAoPadrao = !!game.settings.get(MODULE_ID, CFG.voltarAoPadrao);
		await gravar(R.registrarRolagem(lerEstado(), { total, dado, ruido, usuario: usuario.name }, { voltarAoPadrao, porMestre: usuario.isGM }));
	},

	async liberar({ valor }, usuario) {
		if (!usuario.isGM) return;
		await gravar(R.definirLiberada(lerEstado(), valor));
	}
};

async function anunciarCena(cena, quantas) {
	const numero = String(cena).padStart(2, "0");
	await ChatMessage.create({
		speaker: { alias: L("Titulo") },
		content: `<div class="t20em-chat t20em-chat-cena">
			<h3><i class="fa-solid fa-hourglass-end"></i> ${quantas > 1 ? L("Chat.CenasPassaram", { n: quantas }) : L("Chat.CenaPassou")}</h3>
			<p>${L("Chat.CenaTexto")}</p>
			<p class="t20em-chat-rodape">${L("Chat.AgoraCena", { cena: numero })}</p>
		</div>`
	});
}

/* ---------------- Socket ---------------- */

export const souMestreAtivo = () => (game.users.activeGM ? game.users.activeGM.isSelf : game.user.isGM);

/*
 * O mestre atende um pedido por vez: sem a fila, dois jogadores que clicam juntos leriam o mesmo
 * estado ("liberada") antes de o primeiro gravar, e os dois levariam a vez.
 */
let fila = Promise.resolve();
function enfileirar(tarefa) {
	const resultado = fila.then(tarefa);
	fila = resultado.catch(() => {});
	return resultado;
}

/** Respostas do mestre aguardadas por este cliente (id do pedido → resolver). */
const aguardando = new Map();

export function registrarSocket() {
	game.socket.on(SOCKET, async (mensagem) => {
		const { tipo, dados, userId, id } = mensagem ?? {};
		if (tipo === "resposta") {
			if (userId === game.user.id) aguardando.get(id)?.(dados);
			return;
		}
		if (!souMestreAtivo()) return;
		const usuario = game.users.get(userId);
		const fn = tratadores[tipo];
		if (!fn || !usuario) return log("pedido desconhecido", mensagem);
		let resposta = null;
		try {
			resposta = await enfileirar(() => fn(dados ?? {}, usuario));
		} catch (erro) {
			console.error(`${MODULE_ID} | falha ao atender pedido`, mensagem, erro);
		}
		if (id) game.socket.emit(SOCKET, { tipo: "resposta", id, userId, dados: resposta ?? null });
	});
}

/** Envia um pedido ao mestre (ou executa na hora, se este cliente é o mestre ativo). */
export async function pedir(tipo, dados) {
	if (!game.users.activeGM) {
		ui.notifications.warn(L("SemMestre"));
		return false;
	}
	if (souMestreAtivo()) {
		await enfileirar(() => tratadores[tipo]?.(dados, game.user));
		return true;
	}
	game.socket.emit(SOCKET, { tipo, dados, userId: game.user.id });
	return true;
}

/** Envia um pedido ao mestre e espera a resposta (null se não houver mestre ou ele não responder). */
async function perguntar(tipo, dados) {
	if (!game.users.activeGM) {
		ui.notifications.warn(L("SemMestre"));
		return null;
	}
	if (souMestreAtivo()) return enfileirar(() => tratadores[tipo]?.(dados, game.user));
	const id = foundry.utils.randomID();
	return new Promise((resolve) => {
		const timer = setTimeout(() => {
			aguardando.delete(id);
			resolve(null);
		}, 10000);
		aguardando.set(id, (resposta) => {
			clearTimeout(timer);
			aguardando.delete(id);
			resolve(resposta);
		});
		game.socket.emit(SOCKET, { tipo, dados, userId: game.user.id, id });
	});
}

/* ---------------- Rolagem de encontro ---------------- */

/** Rola o dado de encontro da categoria atual no chat e registra o resultado. */
export async function rolarEncontro() {
	const estado = lerEstado();
	if (!R.podeRolar(estado, game.user.isGM)) {
		ui.notifications.warn(L("Encontro.Bloqueada"));
		return null;
	}
	// jogador: pede a vez ao mestre antes de rolar; só o primeiro leva, e só ele rola no chat
	if (!game.user.isGM) {
		const resposta = await perguntar("pedirVez", {});
		if (!resposta?.ok) {
			if (resposta) ui.notifications.info(L("Encontro.OutroRolou"));
			else if (game.users.activeGM) ui.notifications.warn(L("Encontro.SemResposta"));
			return null;
		}
	}
	const nivel = R.nivel(estado.ruido);
	const roll = await new Roll(`1d${nivel.dado}`).evaluate();
	const encontro = R.haEncontro(roll.total);
	const flavor = `<div class="t20em-chat">
		<h3>${L("Chat.RolagemTitulo")}</h3>
		<p>${L(`Niveis.${nivel.id}.Nome`)} · 1d${nivel.dado} — ${L("Encontro.Regra")}</p>
		<p class="t20em-chat-resultado ${encontro ? "sim" : "nao"}">${encontro ? L("Chat.Encontro") : L("Chat.SemEncontro")}</p>
	</div>`;
	await roll.toMessage({ speaker: ChatMessage.getSpeaker(), flavor });
	await pedir("rolagem", { total: roll.total, dado: nivel.dado, ruido: nivel.id });
	return roll;
}
