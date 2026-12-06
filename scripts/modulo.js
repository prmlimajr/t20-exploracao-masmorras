export const MODULE_ID = "t20-exploracao-masmorras";
export const SOCKET = `module.${MODULE_ID}`;

/** Chaves das configurações. */
export const CFG = Object.freeze({
	estado: "estado", // world: ruído, segmentos, cena e última rolagem
	exibido: "exibido", // world: painel mostrado para todos
	jogadoresAlteram: "jogadoresAlteram", // world: jogadores mudam ruído e tempo
	voltarAoPadrao: "voltarAoPadrao", // world: após rolar o encontro, ruído volta para padrão
	posicao: "posicao", // client: última posição do painel
	modo: "modo" // client: "completo" ou "compacto"
});

export const L = (chave, dados) =>
	dados ? game.i18n.format(`T20EM.${chave}`, dados) : game.i18n.localize(`T20EM.${chave}`);

export const caminho = (relativo) => `modules/${MODULE_ID}/${relativo}`;

export const log = (...args) => console.log(`${MODULE_ID} |`, ...args);
