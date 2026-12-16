import { create } from "zustand";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { clearResolvedColors } from "../lib/colors";

/** What the user picked in the settings menu. `system` follows the Windows light/dark mode. */
export type ThemePreference = "system" | "light" | "dark";
export type Theme = "light" | "dark";

interface ThemeState {
  preference: ThemePreference;
  /** The theme on screen (`preference` with `system` resolved). */
  theme: Theme;
  setPreference: (preference: ThemePreference) => void;
}

const THEME_KEY = "dispace.theme";
/** Window background behind the page (seen while resizing), the --papel of each theme. */
const WINDOW_BACKGROUND: Record<Theme, string> = { light: "#f3eadb", dark: "#2e231c" };

const systemDark = window.matchMedia("(prefers-color-scheme: dark)");

function readPreference(): ThemePreference {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return value === "light" || value === "dark" ? value : "system";
  } catch {
    return "system";
  }
}

function resolve(preference: ThemePreference): Theme {
  if (preference === "system") return systemDark.matches ? "dark" : "light";
  return preference;
}

/** Puts the theme on the page (the tokens switch on `data-theme`) and on the window. */
function apply(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  clearResolvedColors(); // the canvas cache holds the old theme's colors
  void getCurrentWindow()
    .setBackgroundColor(WINDOW_BACKGROUND[theme])
    .catch(() => undefined);
}

const initialPreference = readPreference();
const initialTheme = resolve(initialPreference);
// Applied on import, before the first render, so the window never shows the wrong theme.
apply(initialTheme);

export const useThemeStore = create<ThemeState>((set, get) => ({
  preference: initialPreference,
  theme: initialTheme,

  setPreference: (preference) => {
    try {
      localStorage.setItem(THEME_KEY, preference);
    } catch {
      // Not remembered, but still applies to this run.
    }
    const theme = resolve(preference);
    if (theme !== get().theme) apply(theme);
    set({ preference, theme });
  },
}));

// Windows switched between light and dark: follow it when the preference is "system".
systemDark.addEventListener("change", () => {
  const { preference, theme } = useThemeStore.getState();
  const next = resolve(preference);
  if (next === theme) return;
  apply(next);
  useThemeStore.setState({ theme: next });
});
