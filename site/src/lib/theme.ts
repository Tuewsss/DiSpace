// Light/dark theme of the site. The inline script in each HTML page sets data-theme before the
// first paint; this module keeps it in sync afterwards. No saved choice = follow the system.
import { useEffect, useState } from "react";

export type Theme = "light" | "dark";

const KEY = "dispace-tema";
const THEME_COLOR: Record<Theme, string> = { light: "#F3EADB", dark: "#2E231C" };
// Tab icon of each theme: terracotta with a cream cat, or the dark theme's accent with a dark cat.
const FAVICON: Record<Theme, string> = { light: "/favicon-natal.png", dark: "/favicon-natal-escuro.png" };
const systemDark = window.matchMedia("(prefers-color-scheme: dark)");

function saved(): Theme | null {
  try {
    const value = localStorage.getItem(KEY);
    return value === "light" || value === "dark" ? value : null;
  } catch {
    return null;
  }
}

function current(): Theme {
  return saved() ?? (systemDark.matches ? "dark" : "light");
}

function apply(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.setAttribute("content", THEME_COLOR[theme]);
  document.querySelector<HTMLLinkElement>('link[rel="icon"]')?.setAttribute("href", FAVICON[theme]);
}

/** The active theme and a toggle that saves the choice. */
export function useTheme(): [Theme, () => void] {
  const [theme, setTheme] = useState<Theme>(current);

  useEffect(() => {
    // The system switched light/dark: follow it while the visitor has not chosen.
    const onSystem = () => {
      if (saved() !== null) return;
      const next = current();
      apply(next);
      setTheme(next);
    };
    // Another tab changed the choice.
    const onStorage = (e: StorageEvent) => {
      if (e.key !== KEY) return;
      const next = current();
      apply(next);
      setTheme(next);
    };
    systemDark.addEventListener("change", onSystem);
    window.addEventListener("storage", onStorage);
    return () => {
      systemDark.removeEventListener("change", onSystem);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const toggle = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // Private mode without storage: the switch still works for this page.
    }
    apply(next);
    setTheme(next);
  };

  return [theme, toggle];
}
