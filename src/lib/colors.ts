import type { Category } from "./api";

/**
 * Treemap colors by category, dark-mode steps of the reference categorical palette.
 * The order is fixed: a category always has the same color, whatever is on screen.
 *
 * With more than three hues next to each other in any combination (as in a treemap) no
 * palette clears the color-blind separation checks, so color is never the only cue:
 * blocks carry their names, the tooltip names the category and the legend lists them.
 */
export const CATEGORY_COLOR: Record<Category, string> = {
  system: "#338ced", // blue
  audio: "#e76624", // orange
  image: "#00a888", // aqua
  video: "#e24d8b", // magenta
  code: "#0aac23", // green
  archive: "#9887ef", // violet
  other: "#6b7280", // neutral gray
};

export const CATEGORY_LABEL: Record<Category, string> = {
  video: "Vídeo",
  image: "Imagem",
  audio: "Áudio",
  code: "Código",
  system: "Programas e sistema",
  archive: "Compactados",
  other: "Outros",
};

/** Legend order. */
export const CATEGORIES: Category[] = [
  "video",
  "image",
  "audio",
  "code",
  "system",
  "archive",
  "other",
];

/** Gray of the merged "outros" blocks and of skipped entries. */
export const MERGED_COLOR = "#3a404a";
