/**
 * Language of the current page. Each page is its own HTML file, so the language comes from its
 * <html lang>: the English pages live under /en/ with lang="en"; everything else is Portuguese.
 */
export type Lang = "pt" | "en";

export const LANG: Lang = document.documentElement.lang.toLowerCase().startsWith("en") ? "en" : "pt";

/** Locale for numbers and dates. */
export const LOCALE = LANG === "en" ? "en-US" : "pt-BR";

/** Picks the text (or element) for the current page's language. */
export function tr<T>(pt: T, en: T): T {
  return LANG === "en" ? en : pt;
}
