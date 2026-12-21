// Ordem das cenas e duração de cada corte. Para mudar o ritmo, edite só a lista CORTES:
// trocar a ordem, a cena, o fundo ou a duração de uma linha. O encerramento ocupa o que sobra até
// DURACAO_TOTAL. (Este arquivo não importa nada, para o `npm run tempos` rodar direto no Node.)

export const FPS = 30;
export const DURACAO_TOTAL = 240; // 8 s

export type Cena =
  | "treemap"
  | "pastas"
  | "contagem"
  | "categorias"
  | "jogos"
  | "pontilhado"
  | "meioTom"
  | "letras"
  | "lixeira"
  | "busca"
  | "tunel"
  | "semTravar";

export interface Corte {
  cena: Cena;
  /** papel e terracota só em cortes de 10 frames ou mais (evita flash de claro e escuro). */
  fundo: "papel" | "argila" | "escuro" | "terracota";
  frames: number;
}

export const CORTES: Corte[] = [
  { cena: "treemap", fundo: "argila", frames: 2 },
  { cena: "pastas", fundo: "escuro", frames: 2 },
  { cena: "contagem", fundo: "argila", frames: 3 },
  { cena: "categorias", fundo: "escuro", frames: 3 },
  { cena: "jogos", fundo: "argila", frames: 4 },
  { cena: "pontilhado", fundo: "escuro", frames: 4 },
  { cena: "meioTom", fundo: "argila", frames: 5 },
  { cena: "letras", fundo: "escuro", frames: 5 },
  { cena: "tunel", fundo: "argila", frames: 6 },
  { cena: "treemap", fundo: "escuro", frames: 6 },
  { cena: "pastas", fundo: "argila", frames: 7 },
  { cena: "contagem", fundo: "escuro", frames: 7 },
  { cena: "pontilhado", fundo: "argila", frames: 8 },
  { cena: "letras", fundo: "escuro", frames: 9 },
  { cena: "busca", fundo: "papel", frames: 10 },
  { cena: "jogos", fundo: "terracota", frames: 11 },
  { cena: "lixeira", fundo: "argila", frames: 12 },
  { cena: "treemap", fundo: "papel", frames: 14 },
  { cena: "categorias", fundo: "terracota", frames: 16 },
  { cena: "semTravar", fundo: "papel", frames: 30 },
];

/** Frame em que cada corte começa. */
export function inicios(cortes: Corte[] = CORTES): number[] {
  const saida: number[] = [];
  let frame = 0;
  for (const corte of cortes) {
    saida.push(frame);
    frame += corte.frames;
  }
  return saida;
}

/** Frame em que o encerramento começa (fim do último corte). */
export function inicioEncerramento(cortes: Corte[] = CORTES): number {
  return cortes.reduce((total, corte) => total + corte.frames, 0);
}

/** Segundo em que cada corte começa (para alinhar a música). O último item é o encerramento. */
export function segundosDosCortes(cortes: Corte[] = CORTES): number[] {
  return [...inicios(cortes), inicioEncerramento(cortes)].map((frame) => frame / FPS);
}
