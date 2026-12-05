import assert from "node:assert/strict";
import * as R from "../scripts/regras.js";

const testes = {
	"dados por categoria"() {
		assert.deepEqual(R.NIVEIS.map((n) => n.dado), [8, 6, 4, 3]);
		assert.equal(R.nivel("xyz").id, "padrao");
	},
	"normalizar corrige estado inválido"() {
		assert.deepEqual(R.normalizar(null), R.estadoInicial());
		const e = R.normalizar({ ruido: "?", segmentos: 9, cena: 0 });
		assert.equal(e.ruido, "padrao");
		assert.equal(e.segmentos, 5);
		assert.equal(e.cena, 1);
	},
	"avançar acumula e fecha cenas"() {
		let { estado, cenasConcluidas } = R.avancar({ segmentos: 3, cena: 1 }, 2);
		assert.equal(estado.segmentos, 5);
		assert.equal(cenasConcluidas, 0);
		({ estado, cenasConcluidas } = R.avancar(estado, 2));
		assert.equal(estado.segmentos, 1);
		assert.equal(estado.cena, 2);
		assert.equal(cenasConcluidas, 1);
		({ estado, cenasConcluidas } = R.avancar(estado, R.ACOES.muitoLonga));
		assert.equal(estado.segmentos, 1);
		assert.equal(estado.cena, 3);
		assert.equal(cenasConcluidas, 1);
	},
	"voltar desfaz um segmento"() {
		assert.equal(R.voltar({ segmentos: 2, cena: 1 }).segmentos, 1);
		assert.deepEqual(
			[R.voltar({ segmentos: 0, cena: 3 }).cena, R.voltar({ segmentos: 0, cena: 3 }).segmentos],
			[2, 5]
		);
		const zero = R.voltar({ segmentos: 0, cena: 1 });
		assert.equal(zero.segmentos, 0);
		assert.equal(zero.cena, 1);
	},
	"clicar na trilha"() {
		assert.equal(R.definirSegmentos({ segmentos: 1 }, 4).estado.segmentos, 4);
		assert.equal(R.definirSegmentos({ segmentos: 4 }, 2).estado.segmentos, 2);
		assert.equal(R.definirSegmentos({ segmentos: 3 }, 3).estado.segmentos, 2);
		const fim = R.definirSegmentos({ segmentos: 4, cena: 2 }, 6);
		assert.equal(fim.cenasConcluidas, 1);
		assert.equal(fim.estado.cena, 3);
		assert.equal(fim.estado.segmentos, 0);
	},
	"rolagem de encontro"() {
		assert.equal(R.haEncontro(1), true);
		assert.equal(R.haEncontro(2), false);
		const e = R.registrarRolagem({ ruido: "barulhento" }, { total: 1, dado: 4, ruido: "barulhento" });
		assert.equal(e.ultima.encontro, true);
		assert.equal(e.ruido, "padrao");
		const mantem = R.registrarRolagem({ ruido: "silencioso" }, { total: 5, dado: 8, ruido: "silencioso" }, { voltarAoPadrao: false });
		assert.equal(mantem.ruido, "silencioso");
		assert.equal(mantem.ultima.encontro, false);
	}
};

let falhas = 0;
for (const [nome, fn] of Object.entries(testes)) {
	try {
		fn();
		console.log("ok   -", nome);
	} catch (erro) {
		falhas++;
		console.error("FALHA -", nome, "\n", erro.message);
	}
}
process.exit(falhas ? 1 : 0);
