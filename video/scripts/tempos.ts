// `npm run tempos`: imprime o segundo de cada corte, para alinhar a música num editor.
import { CORTES, DURACAO_TOTAL, FPS, inicioEncerramento, segundosDosCortes } from "../src/cortes.ts";

const segundos = segundosDosCortes();
const formatar = (s: number) => s.toFixed(2).replace(".", ",");

CORTES.forEach((corte, i) => {
  console.log(`corte ${i + 1}: ${formatar(segundos[i])} s  (${corte.cena}, ${corte.frames} frames)`);
});
console.log(`encerramento: ${formatar(segundos[CORTES.length])} s`);
console.log(`fim: ${formatar(DURACAO_TOTAL / FPS)} s`);

const sobra = DURACAO_TOTAL - inicioEncerramento();
if (sobra < 30) console.warn(`Atenção: o encerramento ficou com só ${sobra} frames.`);
