// Cores, fontes e medidas do vídeo, lidas dos tokens do app.
// Fonte única das cores: src/styles/tokens.css (importado como texto, ver remotion.config.ts).
// Mudou uma cor lá, o próximo render já sai com ela.
import { tr } from "../../site/src/lib/i18n";
import tokensCss from "../../src/styles/tokens.css?raw";

type Tokens = Record<string, string>;

/** Lê as variáveis (`--nome: valor;`) do primeiro bloco que começa com `seletor`. */
function lerBloco(css: string, seletor: string): Tokens {
  const inicio = css.indexOf(seletor);
  if (inicio < 0) throw new Error(`tokens.css: bloco "${seletor}" não encontrado`);
  const abre = css.indexOf("{", inicio);
  const fecha = css.indexOf("}", abre);
  const corpo = css.slice(abre + 1, fecha).replace(/\/\*[\s\S]*?\*\//g, "");
  const tokens: Tokens = {};
  for (const m of corpo.matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)) tokens[m[1]] = m[2].trim();
  return tokens;
}

const claro = lerBloco(tokensCss, ":root {");
const escuro: Tokens = { ...claro, ...lerBloco(tokensCss, ':root[data-theme="dark"]') };

function token(tokens: Tokens, nome: string): string {
  const valor = tokens[nome];
  if (valor === undefined) throw new Error(`tokens.css: --${nome} não existe`);
  return valor;
}

/** Categorias de arquivo, na ordem e com os nomes do app (src/lib/colors.ts). */
export type Categoria = "video" | "appData" | "system" | "document" | "image" | "archive" | "other";

export const CATEGORIAS: Categoria[] = ["video", "appData", "system", "document", "image", "archive", "other"];

export const NOME_CATEGORIA: Record<Categoria, string> = {
  video: tr("Vídeos", "Videos"),
  appData: tr("Apps e dados", "Apps and data"),
  system: tr("Sistema", "System"),
  document: tr("Documentos", "Documents"),
  image: tr("Imagens", "Images"),
  archive: tr("Compactados e instaladores", "Archives and installers"),
  other: tr("Outros", "Other"),
};

const TOKEN_CATEGORIA: Record<Categoria, string> = {
  video: "cat-video",
  appData: "cat-app-data",
  system: "cat-system",
  document: "cat-document",
  image: "cat-image",
  archive: "cat-archive",
  other: "cat-other",
};

/**
 * Fundo de uma cena. Os cortes rápidos alternam só entre os dois escuros (mesma luminância,
 * sem efeito de flash); claro e terracota entram só nos cortes de 10 frames ou mais.
 */
export type Fundo = "papel" | "argila" | "escuro" | "terracota";

export interface Paleta {
  fundo: Fundo;
  /** Cor do fundo. */
  base: string;
  /** Texto principal. */
  tinta: string;
  /** Texto secundário. */
  tintaSuave: string;
  /** Cor de destaque (porcentagens, cursor, pontos). */
  destaque: string;
  /** Segundo tom de apoio. */
  apoio: string;
  /** Superfície de cartões sobre o fundo. */
  cartao: string;
  /** Selo ("Vai para a Lixeira..."). */
  seloFundo: string;
  seloTexto: string;
  /** Logo do gato a usar. */
  gato: "marrom" | "creme";
  /** Cor de cada categoria (pastel no claro, tom fundo no escuro). */
  categoria: Record<Categoria, string>;
  /** Texto sobre os blocos de categoria. */
  tintaBloco: string;
  /** Cor misturada aos blocos de dentro (35%), como no treemap do app. */
  netos: string;
}

function categorias(tokens: Tokens): Record<Categoria, string> {
  const saida = {} as Record<Categoria, string>;
  for (const c of CATEGORIAS) saida[c] = token(tokens, TOKEN_CATEGORIA[c]);
  return saida;
}

export const PALETAS: Record<Fundo, Paleta> = {
  papel: {
    fundo: "papel",
    base: token(claro, "papel"),
    tinta: token(claro, "argila"),
    tintaSuave: token(claro, "argila-media"),
    destaque: token(claro, "destaque"),
    apoio: token(claro, "terracota"),
    cartao: token(claro, "papel-claro"),
    seloFundo: token(claro, "selo-fundo"),
    seloTexto: token(claro, "selo-texto"),
    gato: "marrom",
    categoria: categorias(claro),
    tintaBloco: token(claro, "treemap-tinta"),
    netos: token(claro, "treemap-netos"),
  },
  argila: {
    fundo: "argila",
    base: token(claro, "argila"),
    tinta: token(claro, "creme-logo"),
    tintaSuave: token(escuro, "argila-media"),
    destaque: token(escuro, "destaque"),
    apoio: token(escuro, "terracota"),
    cartao: token(escuro, "papel"), // o fundo do tema escuro, mais fundo que a argila
    seloFundo: token(escuro, "selo-fundo"),
    seloTexto: token(escuro, "selo-texto"),
    gato: "creme",
    categoria: categorias(escuro),
    tintaBloco: token(escuro, "treemap-tinta"),
    netos: token(escuro, "treemap-netos"),
  },
  escuro: {
    fundo: "escuro",
    base: token(escuro, "papel"),
    tinta: token(claro, "creme-logo"),
    tintaSuave: token(escuro, "argila-media"),
    destaque: token(escuro, "destaque"),
    apoio: token(escuro, "terracota"),
    cartao: token(escuro, "areia-forte"),
    seloFundo: token(escuro, "selo-fundo"),
    seloTexto: token(escuro, "selo-texto"),
    gato: "creme",
    categoria: categorias(escuro),
    tintaBloco: token(escuro, "treemap-tinta"),
    netos: token(escuro, "treemap-netos"),
  },
  // A terracota dos tokens (#b8664a) dá só 3,6:1 com o gato creme; o tom mais fundo da mesma
  // família (--destaque-texto) passa de 5,6:1, que é o que a regra do logo pede (4,5:1 ou mais).
  terracota: {
    fundo: "terracota",
    base: token(claro, "destaque-texto"),
    tinta: token(claro, "creme-logo"),
    tintaSuave: token(claro, "damasco"),
    destaque: token(claro, "botao-claro"),
    apoio: token(claro, "damasco"),
    cartao: token(claro, "destaque-hover"),
    seloFundo: token(claro, "selo-fundo"),
    seloTexto: token(claro, "selo-texto"),
    gato: "creme",
    // Pastéis do tema claro: sobre a terracota funda eles contrastam mais que os tons escuros.
    categoria: categorias(claro),
    tintaBloco: token(claro, "treemap-tinta"),
    netos: token(claro, "treemap-netos"),
  },
};

export const FONTE = {
  titulo: '"Bricolage Grotesque", sans-serif',
  rotulo: '"Instrument Sans", sans-serif',
  mono: '"JetBrains Mono", monospace',
};

/** Medidas dos blocos do treemap do app (src/components/browser/Treemap.tsx). */
export const BLOCO = {
  raio: 12,
  raioInterno: 9,
  espaco: 3,
  espacoInterno: 4,
};

/** Tamanho do gato em 1080p e o raio da placa atrás dele. */
export const GATO = {
  tamanho: 140,
  raioPlaca: 28,
};

/** Escala das medidas: 1 em 1080 de altura (ou largura, no quadrado). */
export function escala(largura: number, altura: number): number {
  return Math.min(largura, altura) / 1080;
}
