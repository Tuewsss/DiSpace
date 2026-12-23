import { useEffect, useState } from "react";
import { Menu, Moon, Sun, X } from "lucide-react";
import { LANG, tr } from "../lib/i18n";
import { switchLanguage } from "../lib/languageSwitch";
import { PAGES, otherLanguageUrl, type PageKey } from "../lib/links";
import { useTheme, type Theme } from "../lib/theme";
import { Logo } from "./Logo";

const NAV: { label: string; href: string; page?: PageKey }[] = [
  { label: tr("Recursos", "Features"), href: PAGES.features },
  { label: tr("Documentação", "Docs"), href: PAGES.docs, page: "docs" },
  { label: tr("Versões", "Releases"), href: PAGES.versions, page: "versions" },
];

export function Header({ current }: { current: PageKey }) {
  // Phone menu: below the sm breakpoint the links fold into a button.
  const [open, setOpen] = useState(false);
  const [theme, toggleTheme] = useTheme();
  // Stays on top while scrolling; a thin border appears once the page has moved.
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header
      className={`sticky top-0 z-40 border-b bg-papel/90 backdrop-blur-md transition-[border-color,box-shadow] duration-200 ${
        scrolled ? "border-areia-borda shadow-[0_10px_24px_-22px_var(--sombra-cartao)]" : "border-transparent"
      }`}
    >
      <div className="mx-auto max-w-[1200px] px-5 py-3 sm:px-8 sm:py-4">
        <div className="flex items-center justify-between gap-4">
          <a
            href={PAGES.home}
            className="flex min-h-11 items-center gap-2.5 text-argila no-underline hover:text-argila sm:gap-3"
          >
            <Logo width={44} className="h-auto w-9 sm:w-11" />
            <span className="font-display text-[22px] font-extrabold tracking-[-0.02em] sm:text-[26px]">DiSpace</span>
            <span className="sr-only">{tr("— página inicial", "— home page")}</span>
          </a>

          <nav aria-label={tr("Principal", "Main")} className="hidden items-center gap-x-7 font-medium sm:flex">
            {NAV.map(({ label, href, page }) => {
              const active = page === current;
              return (
                <a
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex min-h-11 items-center no-underline transition-colors hover:text-destaque-texto ${active ? "text-destaque-texto" : "text-argila"}`}
                >
                  {label}
                </a>
              );
            })}
            <LanguageLink current={current} />
            <ThemeButton theme={theme} onToggle={toggleTheme} />
            <a href={PAGES.download} className="btn btn-primario rounded-full px-[22px]">
              {tr("Baixar grátis", "Free download")}
            </a>
          </nav>

          {/* Phone: only Download and the menu button; language and theme live inside the menu. */}
          <div className="flex items-center gap-2 sm:hidden">
            <a href={PAGES.download} className="btn btn-primario rounded-full px-4 text-[15px]">
              {tr("Baixar", "Download")}
            </a>
            <button
              type="button"
              aria-expanded={open}
              aria-controls="menu-celular"
              onClick={() => setOpen((v) => !v)}
              className="flex size-11 cursor-pointer items-center justify-center rounded-full border-2 border-borda-botao text-argila"
            >
              {open ? (
                <X size={20} strokeWidth={2.25} aria-hidden="true" />
              ) : (
                <Menu size={20} strokeWidth={2.25} aria-hidden="true" />
              )}
              <span className="sr-only">{open ? tr("Fechar menu", "Close menu") : tr("Abrir menu", "Open menu")}</span>
            </button>
          </div>
        </div>

        {open && (
          <nav id="menu-celular" aria-label={tr("Principal", "Main")} className="menu-celular mt-3 sm:hidden">
            <ul className="m-0 flex list-none flex-col rounded-[18px] border border-areia-borda bg-papel-claro p-2 shadow-flutuante">
              {NAV.map(({ label, href, page }) => {
                const active = page === current;
                return (
                  <li key={href}>
                    <a
                      href={href}
                      aria-current={active ? "page" : undefined}
                      onClick={() => setOpen(false)}
                      className={`block rounded-xl px-4 py-3 text-[17px] font-medium no-underline hover:bg-areia ${active ? "text-destaque-texto" : "text-argila"}`}
                    >
                      {label}
                    </a>
                  </li>
                );
              })}
              <li className="mt-1 flex items-center justify-between gap-3 border-t border-areia-borda px-4 pt-3 pb-1">
                <span className="text-sm text-argila-suave">{tr("Idioma e tema", "Language and theme")}</span>
                <span className="flex items-center gap-2">
                  <LanguageLink current={current} />
                  <ThemeButton theme={theme} onToggle={toggleTheme} />
                </span>
              </li>
            </ul>
          </nav>
        )}
      </div>
    </header>
  );
}

/** Link to the same page in the other language: shows the language it switches to. */
function LanguageLink({ current }: { current: PageKey }) {
  const label = LANG === "en" ? "Ver em português" : "View in English";
  const href = otherLanguageUrl(current);
  return (
    <a
      href={href}
      onClick={(e) => {
        // Ctrl/Shift/middle click keep their usual meaning (new tab, new window).
        if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        switchLanguage(href);
      }}
      hrefLang={LANG === "en" ? "pt-BR" : "en"}
      lang={LANG === "en" ? "pt-BR" : "en"}
      title={label}
      className="flex size-11 flex-none items-center justify-center rounded-full border-2 border-borda-botao text-sm font-semibold text-argila no-underline transition-colors hover:bg-areia hover:text-argila"
    >
      <span aria-hidden="true">{LANG === "en" ? "PT" : "EN"}</span>
      <span className="sr-only">{label}</span>
    </a>
  );
}

/** Light/dark switch: shows the theme it switches to. */
function ThemeButton({ theme, onToggle }: { theme: Theme; onToggle: () => void }) {
  const label = theme === "dark" ? tr("Usar tema claro", "Use light theme") : tr("Usar tema escuro", "Use dark theme");
  return (
    <button
      type="button"
      onClick={onToggle}
      title={label}
      className="flex size-11 flex-none cursor-pointer items-center justify-center rounded-full border-2 border-borda-botao text-argila transition-colors hover:bg-areia"
    >
      {theme === "dark" ? (
        <Sun size={20} strokeWidth={2.25} aria-hidden="true" />
      ) : (
        <Moon size={20} strokeWidth={2.25} aria-hidden="true" />
      )}
      <span className="sr-only">{label}</span>
    </button>
  );
}
