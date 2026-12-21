// Efeitos sonoros: qual arquivo toca, em que frame e com que volume. Para tirar um som, apague a
// linha dele aqui; para mudar o som em si, ajuste scripts/gerar-sons.mjs e rode `npm run sons`.
import { CORTES, inicioEncerramento, inicios } from "./cortes";
import { DESLIZA, DIGITA, NOME, POR_LETRA } from "./cenas/Encerramento";
import { frameDos100 } from "./cenas/SemTravar";

export interface Som {
  /** Nome para achar no Studio. */
  nome: string;
  arquivo: string;
  frame: number;
  volume: number;
}

/** Arquivos que `npm run sons` gera em public/audio/. */
export const EFEITOS = [
  "corte-1.wav",
  "corte-2.wav",
  "corte-3.wav",
  "corte-4.wav",
  "subida.wav",
  "plim.wav",
  "tum.wav",
  "tecla.wav",
];

/** Tom do tique no corte `i`: agudo nos cortes rápidos, grave nos lentos (a roleta freando). */
function tomDoCorte(i: number): number {
  if (i < 6) return 1;
  if (i < 11) return 2;
  if (i < 15) return 3;
  return 4;
}

export function sons(): Som[] {
  const comeco = inicios();
  const fim = inicioEncerramento();
  const lista: Som[] = [];

  // Subida por baixo dos cortes, crescendo até o encerramento.
  lista.push({ nome: "subida", arquivo: "subida.wav", frame: 0, volume: 0.45 });

  // Um tique em cada corte (o primeiro corte começa com o vídeo, sem tique).
  for (let i = 1; i < CORTES.length; i++) {
    const tom = tomDoCorte(i);
    lista.push({ nome: `corte ${i + 1}`, arquivo: `corte-${tom}.wav`, frame: comeco[i], volume: 0.55 });
  }

  // Plim quando a barra do DiSpace chega a 100%.
  const semTravar = CORTES.findIndex((c) => c.cena === "semTravar");
  if (semTravar >= 0) {
    lista.push({
      nome: "plim (100%)",
      arquivo: "plim.wav",
      frame: comeco[semTravar] + frameDos100(CORTES[semTravar].frames),
      volume: 0.7,
    });
  }

  // Tum quando o gato desliza, e um clique por letra de "DiSpace".
  lista.push({ nome: "tum", arquivo: "tum.wav", frame: fim + DESLIZA - 2, volume: 1 });
  for (let i = 0; i < NOME.length; i++) {
    lista.push({ nome: `tecla ${NOME[i]}`, arquivo: "tecla.wav", frame: fim + DIGITA + i * POR_LETRA, volume: 0.45 });
  }

  return lista;
}
