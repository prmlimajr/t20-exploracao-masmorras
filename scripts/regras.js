/**
 * Regras puras de exploração de masmorras (Tormenta20, Regras Opcionais, cap. 4).
 * Sem dependência do Foundry: testadas em Node (testes/regras.test.mjs).
 *
 * - Ruído: quatro categorias que mudam o dado de encontro (d8, d6, d4, d3); resultado 1 = encontro.
 * - Tempo: cada cena dura 6 segmentos; ações curta (+1), longa (+2) e muito longa (+6).
 * - Encontro: os jogadores só rolam quando o mestre libera; cada liberação vale uma rolagem.
 *   Quem clica primeiro recebe a vez (o mestre atende um pedido por vez) e só ele rola.
 */

export const SEGMENTOS_POR_CENA = 6;

/** Categorias de barulho, da mais discreta à mais ruidosa. */
export const NIVEIS = Object.freeze([
	{ id: "silencioso", dado: 8 },
	{ id: "padrao", dado: 6 },
	{ id: "barulhento", dado: 4 },
	{ id: "estrondoso", dado: 3 }
]);

export const NIVEL_PADRAO = "padrao";

/** Ações e quantos segmentos cada uma consome. */
export const ACOES = Object.freeze({ curta: 1, longa: 2, muitoLonga: 6 });

export function nivel(id) {
	return NIVEIS.find((n) => n.id === id) ?? NIVEIS.find((n) => n.id === NIVEL_PADRAO);
}

export function estadoInicial() {
	return { ruido: NIVEL_PADRAO, segmentos: 0, cena: 1, ultima: null, liberada: false, vez: null };
}

/** Corrige um estado vindo das configurações (campos ausentes ou fora da faixa). */
export function normalizar(bruto) {
	const base = estadoInicial();
	const e = { ...base, ...(bruto ?? {}) };
	e.ruido = nivel(e.ruido).id;
	e.segmentos = Math.min(SEGMENTOS_POR_CENA - 1, Math.max(0, Math.trunc(Number(e.segmentos) || 0)));
	e.cena = Math.max(1, Math.trunc(Number(e.cena) || 1));
	e.ultima = e.ultima && typeof e.ultima === "object" ? e.ultima : null;
	e.liberada = e.liberada === true;
	e.vez = typeof e.vez === "string" && e.vez ? e.vez : null;
	return e;
}

/**
 * Avança `n` segmentos. A cada 6 acumulados uma cena se passa.
 * @returns {{estado: object, cenasConcluidas: number}}
 */
export function avancar(estado, n) {
	const e = normalizar(estado);
	const total = e.segmentos + Math.max(0, Math.trunc(n) || 0);
	const cenasConcluidas = Math.floor(total / SEGMENTOS_POR_CENA);
	return {
		estado: { ...e, segmentos: total % SEGMENTOS_POR_CENA, cena: e.cena + cenasConcluidas },
		cenasConcluidas
	};
}

/** Desfaz um segmento (volta para a cena anterior se necessário; nunca antes da cena 1, segmento 0). */
export function voltar(estado) {
	const e = normalizar(estado);
	if (e.segmentos > 0) return { ...e, segmentos: e.segmentos - 1 };
	if (e.cena > 1) return { ...e, cena: e.cena - 1, segmentos: SEGMENTOS_POR_CENA - 1 };
	return e;
}

/**
 * Clique no segmento `indice` (1..6) da trilha: preenche até ele.
 * Clicar no último preenchido o esvazia; preencher o 6º conclui a cena.
 */
export function definirSegmentos(estado, indice) {
	const e = normalizar(estado);
	const i = Math.min(SEGMENTOS_POR_CENA, Math.max(0, Math.trunc(indice) || 0));
	if (i === e.segmentos) return { estado: { ...e, segmentos: i - 1 }, cenasConcluidas: 0 };
	if (i < e.segmentos) return { estado: { ...e, segmentos: i }, cenasConcluidas: 0 };
	return avancar(e, i - e.segmentos);
}

export function definirRuido(estado, id) {
	return { ...normalizar(estado), ruido: nivel(id).id };
}

/** Resultado 1 no dado de encontro indica encontro. */
export function haEncontro(total) {
	return Number(total) === 1;
}

/** Mestre libera (ou bloqueia) a rolagem de encontro para os jogadores. */
export function definirLiberada(estado, valor) {
	return { ...normalizar(estado), liberada: !!valor, vez: null };
}

/**
 * Um jogador pede a vez de rolar. Só o primeiro pedido com a rolagem liberada leva: a liberação
 * acaba ali e a vez fica com ele (os outros recebem ok = false).
 * @returns {{estado: object, ok: boolean}}
 */
export function concederVez(estado, userId) {
	const e = normalizar(estado);
	if (!e.liberada || !userId) return { estado: e, ok: false };
	return { estado: { ...e, liberada: false, vez: userId }, ok: true };
}

/** A rolagem deste usuário conta? O mestre sempre; o jogador só se a vez for dele. */
export function podeRegistrar(estado, userId, ehMestre) {
	return !!ehMestre || (!!userId && normalizar(estado).vez === userId);
}

/** Quem pode rolar o encontro agora: o mestre sempre; jogadores só com a rolagem liberada. */
export function podeRolar(estado, ehMestre) {
	return !!ehMestre || normalizar(estado).liberada;
}

/**
 * Registra uma rolagem de encontro. Depois dela a categoria volta para padrão
 * (a menos que o grupo continue fazendo barulho), se `voltarAoPadrao`. A rolagem de um jogador
 * encerra a vez dele (e a liberação); a do mestre não mexe em nenhuma das duas.
 */
export function registrarRolagem(estado, { total, dado, ruido, usuario = null }, { voltarAoPadrao = true, porMestre = false } = {}) {
	const e = normalizar(estado);
	const ultima = { total: Number(total), dado: Number(dado), ruido: nivel(ruido).id, encontro: haEncontro(total), usuario };
	const ruidoDepois = voltarAoPadrao ? NIVEL_PADRAO : e.ruido;
	if (porMestre) return { ...e, ultima, ruido: ruidoDepois };
	return { ...e, ultima, ruido: ruidoDepois, liberada: false, vez: null };
}
