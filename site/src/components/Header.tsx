import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { PAGES, type PageKey } from "../lib/links";
import { Logo } from "./Logo";

const NAV: { label: string; href: string; page?: PageKey }[] = [
  { label: "Recursos", href: PAGES.features },
  { label: "Documentação", href: PAGES.docs, page: "docs" },
  { label: "Versões", href: PAGES.versions, page: "versions" },
];

export function Header({ current }: { current: PageKey }) {
  // Phone menu: below the sm breakpoint the links fold into a button.
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="mx-auto max-w-[1200px] px-5 py-4 sm:px-8 sm:py-6">
      <div className="flex items-center justify-between gap-4">
        <a href={PAGES.home} className="flex items-center gap-2.5 text-argila no-underline hover:text-argila sm:gap-3">
          <Logo width={44} className="h-auto w-9 sm:w-11" />
          <span className="font-display text-[22px] font-extrabold tracking-[-0.02em] sm:text-[26px]">DiSpace</span>
          <span className="sr-only">— página inicial</span>
        </a>

        <nav aria-label="Principal" className="hidden items-center gap-x-7 font-medium sm:flex">
          {NAV.map(({ label, href, page }) => {
            const active = page === current;
            return (
              <a
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`py-2 no-underline transition-colors hover:text-destaque-texto ${active ? "text-destaque-texto" : "text-argila"}`}
              >
                {label}
              </a>
            );
          })}
          <a href={PAGES.download} className="btn btn-primario rounded-full px-[22px]">
            Baixar grátis
          </a>
        </nav>

        <div className="flex items-center gap-2 sm:hidden">
          <a href={PAGES.download} className="btn btn-primario rounded-full px-4 text-[15px]">
            Baixar
          </a>
          <button
            type="button"
            aria-expanded={open}
            aria-controls="menu-celular"
            onClick={() => setOpen((v) => !v)}
            className="flex size-11 cursor-pointer items-center justify-center rounded-full border-2 border-borda-botao text-argila"
          >
            {open ? <X size={20} strokeWidth={2.25} aria-hidden="true" /> : <Menu size={20} strokeWidth={2.25} aria-hidden="true" />}
            <span className="sr-only">{open ? "Fechar menu" : "Abrir menu"}</span>
          </button>
        </div>
      </div>

      {open && (
        <nav id="menu-celular" aria-label="Principal" className="menu-celular mt-3 sm:hidden">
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
          </ul>
        </nav>
      )}
    </header>
  );
}
