import { PAGES, type PageKey } from "../lib/links";
import { Logo } from "./Logo";

const NAV: { label: string; href: string; page?: PageKey }[] = [
  { label: "Recursos", href: PAGES.features },
  { label: "Documentação", href: PAGES.docs, page: "docs" },
  { label: "Versões", href: PAGES.versions, page: "versions" },
];

export function Header({ current }: { current: PageKey }) {
  return (
    <header className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-5 py-6 sm:px-8">
      <a href={PAGES.home} className="flex items-center gap-3 text-argila no-underline hover:text-argila">
        <Logo width={44} />
        <span className="font-display text-[26px] font-extrabold tracking-[-0.02em]">DiSpace</span>
        <span className="sr-only">— página inicial</span>
      </a>
      <nav aria-label="Principal" className="flex flex-wrap items-center gap-x-7 gap-y-3 font-medium">
        {NAV.map(({ label, href, page }) => {
          const active = page === current;
          return (
            <a
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`py-2 no-underline hover:text-destaque-texto ${active ? "text-destaque-texto" : "text-argila"}`}
            >
              {label}
            </a>
          );
        })}
        <a href={PAGES.download} className="btn btn-primario rounded-full px-[22px]">
          Baixar grátis
        </a>
      </nav>
    </header>
  );
}
