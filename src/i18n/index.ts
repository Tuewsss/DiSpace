import { create } from "zustand";
import { en } from "./en";
import { es } from "./es";
import { pt, type Messages } from "./pt";

export type { Messages };

export type Lang = "pt" | "en" | "es";
/**
 * What the user picked in the settings. `system` follows the Windows display language;
 * `installer` the language picked in the installer.
 */
export type LangPreference = "system" | "installer" | Lang;

export const LANGS: Lang[] = ["pt", "en", "es"];

/** Each language in its own name: the picker shows them the same in every language. */
export const LANG_NAME: Record<Lang, string> = {
  pt: "Português (Brasil)",
  en: "English (United Kingdom)",
  es: "Español (España)",
};

/** A language found outside the app (Windows, the installer), which the app may not have yet. */
export interface DetectedLang {
  /** In its own name, e.g. "Français". */
  name: string;
  /** The app's language for it, or null when the app is not translated into it yet. */
  lang: Lang | null;
}

const MESSAGES: Record<Lang, Messages> = { pt, en, es };
const LOCALES: Record<Lang, string> = { pt: "pt-BR", en: "en-GB", es: "es-ES" };
const LANG_KEY = "dispace.lang";
/** What the app falls back to when neither Windows nor the installer is in one of its languages. */
const FALLBACK: Lang = "en";

const isLang = (value: string | null): value is Lang => LANGS.some((lang) => lang === value);
const isPreference = (value: string | null): value is LangPreference =>
  value === "system" || value === "installer" || isLang(value);

/** The app's language for a BCP 47 tag ("pt-BR", "es-MX"…): any country counts. */
function langOfTag(tag: string): Lang | null {
  const base = tag.toLowerCase().split("-")[0] ?? "";
  return isLang(base) ? base : null;
}

/** A language tag in its own name, first letter in upper case ("fr-FR" → "Français (France)"). */
function ownName(tag: string): string {
  let name = tag;
  try {
    name = new Intl.DisplayNames([tag], { type: "language" }).of(tag) ?? tag;
  } catch {
    // Unknown tag: keep it as is.
  }
  return name.charAt(0).toLocaleUpperCase(tag) + name.slice(1);
}

/** The Windows display language, as WebView2 reports it. */
export function systemDetected(): DetectedLang {
  const tags = navigator.languages.length > 0 ? navigator.languages : [navigator.language];
  const tag = tags[0] ?? "en";
  const lang = langOfTag(tag);
  return { name: lang === null ? ownName(tag) : LANG_NAME[lang], lang };
}

/** The language the app uses for Windows: its own when the app has it, English otherwise. */
export function systemLang(): Lang {
  return systemDetected().lang ?? FALLBACK;
}

/**
 * The languages of the installer's welcome page, by Windows language id (`DISPACE_LANG_IDS` in
 * src-tauri/installer/hooks.nsh), named as the installer shows them.
 */
const INSTALLER_LANGS: Record<number, DetectedLang> = {
  1046: { name: "Português (Brasil)", lang: "pt" },
  1033: { name: "English", lang: "en" },
  1034: { name: "Español", lang: "es" },
  1036: { name: "Français", lang: null },
  2052: { name: "中文（简体）", lang: null },
  1025: { name: "العربية", lang: null },
  1081: { name: "हिन्दी", lang: null },
  1057: { name: "Bahasa Indonesia", lang: null },
};

/** The installer's language for a Windows language id; null when unknown or not installed. */
export function installerDetected(id: number | null): DetectedLang | null {
  if (id === null) return null;
  const known = INSTALLER_LANGS[id];
  if (known === undefined) return null;
  return known.lang === null ? known : { name: LANG_NAME[known.lang], lang: known.lang };
}

/** The saved choice, or null on the first run (nothing chosen yet). */
function readSaved(): LangPreference | null {
  try {
    const value = localStorage.getItem(LANG_KEY);
    return isPreference(value) ? value : null;
  } catch {
    return null;
  }
}

function resolve(preference: LangPreference, installer: DetectedLang | null): Lang {
  if (preference === "system") return systemLang();
  // Installer language the app doesn't have yet (or no installer): Windows', then English.
  if (preference === "installer") return installer?.lang ?? systemLang();
  return preference;
}

function apply(lang: Lang) {
  document.documentElement.lang = LOCALES[lang];
}

interface LangState {
  preference: LangPreference;
  /** The language on screen (`preference` with `system` and `installer` resolved). */
  lang: Lang;
  /** The language picked in the installer; null when the app was not installed by it. */
  installer: DetectedLang | null;
  setPreference: (preference: LangPreference) => void;
  /** Called once on start, before the first render. On the first run the installer's language wins. */
  setInstaller: (installer: DetectedLang | null) => void;
}

const saved = readSaved();
const initialPreference: LangPreference = saved ?? "system";
const initialLang = resolve(initialPreference, null);
apply(initialLang);

export const useLangStore = create<LangState>((set, get) => ({
  preference: initialPreference,
  lang: initialLang,
  installer: null,
  setPreference: (preference) => {
    try {
      localStorage.setItem(LANG_KEY, preference);
    } catch {
      // Not remembered, but still applies to this run.
    }
    const lang = resolve(preference, get().installer);
    apply(lang);
    set({ preference, lang });
  },
  setInstaller: (installer) => {
    // Nothing chosen yet: follow the installer (not saved, so it keeps following it).
    const preference = saved === null && installer !== null ? "installer" : get().preference;
    const lang = resolve(preference, installer);
    apply(lang);
    set({ installer, preference, lang });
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
