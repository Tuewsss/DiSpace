import { create } from "zustand";
import { en } from "./en";
import { pt, type Messages } from "./pt";

export type { Messages };

export type Lang = "pt" | "en";
/** What the user picked in the settings. `system` follows the Windows display language. */
export type LangPreference = "system" | Lang;

export const LANGS: Lang[] = ["pt", "en"];

/** Each language in its own name: the picker shows them the same in every language. */
export const LANG_NAME: Record<Lang, string> = { pt: "Português (Brasil)", en: "English (United States)" };

const MESSAGES: Record<Lang, Messages> = { pt, en };
const LOCALES: Record<Lang, string> = { pt: "pt-BR", en: "en-US" };
const LANG_KEY = "dispace.lang";

/**
 * The Windows display language, as WebView2 reports it. Portuguese of any country reads the
 * Portuguese texts; every other language gets English.
 */
export function systemLang(): Lang {
  const tags = navigator.languages.length > 0 ? navigator.languages : [navigator.language];
  const first = (tags[0] ?? "").toLowerCase();
  return first.startsWith("pt") ? "pt" : "en";
}

function readPreference(): LangPreference {
  try {
    const value = localStorage.getItem(LANG_KEY);
    return value === "pt" || value === "en" ? value : "system";
  } catch {
    return "system";
  }
}

function resolve(preference: LangPreference): Lang {
  return preference === "system" ? systemLang() : preference;
}

function apply(lang: Lang) {
  document.documentElement.lang = LOCALES[lang];
}

interface LangState {
  preference: LangPreference;
  /** The language on screen (`preference` with `system` resolved). */
  lang: Lang;
  setPreference: (preference: LangPreference) => void;
}

const initialPreference = readPreference();
const initialLang = resolve(initialPreference);
apply(initialLang);

export const useLangStore = create<LangState>((set) => ({
  preference: initialPreference,
  lang: initialLang,
  setPreference: (preference) => {
    try {
      localStorage.setItem(LANG_KEY, preference);
    } catch {
      // Not remembered, but still applies to this run.
    }
    const lang = resolve(preference);
    apply(lang);
    set({ preference, lang });
  },
}));

/** The texts of the language on screen, for components (re-renders when it changes). */
export function useT(): Messages {
  return MESSAGES[useLangStore((s) => s.lang)];
}

/** The texts of the language on screen, outside React. */
export function t(): Messages {
  return MESSAGES[useLangStore.getState().lang];
}

/** The Intl locale of the language on screen. */
export function locale(): string {
  return LOCALES[useLangStore.getState().lang];
}
