import type { Category } from "./api";

/**
 * Category colors as CSS variables (defined in `src/styles/tokens.css`). DOM styles use
 * them as they are; the canvas treemap resolves them with `resolveColor`.
 * The order is fixed: a category always has the same color, whatever is on screen.
 *
 * The pastel tones are close to each other, so color is never the only cue: blocks carry
 * their names, the tooltip names the category and the legend lists them.
 */
export const CATEGORY_COLOR: Record<Category, string> = {
  video: "var(--cat-video)",
  appData: "var(--cat-app-data)",
  system: "var(--cat-system)",
  document: "var(--cat-document)",
  image: "var(--cat-image)",
  archive: "var(--cat-archive)",
  other: "var(--cat-other)",
};

export const CATEGORY_LABEL: Record<Category, string> = {
  video: "Vídeos",
  appData: "Apps e dados",
  system: "Sistema",
  document: "Documentos",
  image: "Imagens",
  archive: "Compactados e instaladores",
  other: "Outros",
};

/** Legend order (as in the design). */
export const CATEGORIES: Category[] = [
  "video",
  "appData",
  "system",
  "document",
  "image",
  "archive",
  "other",
];

/** Color of the merged "outros" blocks and of skipped entries. */
export const MERGED_COLOR = "var(--cat-other)";

const resolved = new Map<string, string>();

/**
 * The actual color behind a token (`"var(--argila)"` or `"--argila"`), for the canvas,
 * which does not understand CSS variables. Plain colors are returned as they are.
 */
export function resolveColor(color: string): string {
  const match = /^(?:var\()?(--[\w-]+)\)?$/.exec(color);
  if (match === null) return color;
  const name = match[1];
  let value = resolved.get(name);
  if (value === undefined) {
    value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    if (value !== "") resolved.set(name, value);
  }
  return value;
}

/** Forgets the resolved colors; called when the theme changes. */
export function clearResolvedColors() {
  resolved.clear();
}
