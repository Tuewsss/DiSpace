import { GITHUB_RELEASES_URL, LICENSE_URL, NEW_ISSUE_URL, PAGES, REPO_URL } from "../lib/links";
import { useLatestInstaller } from "../lib/release";
import { Logo } from "./Logo";

const COLUMNS: { title: string; links: { label: string; href: string }[] }[] = [
  {
    title: "Produto",
    links: [
      { label: "Recursos", href: PAGES.features },
      { label: "Download", href: PAGES.download },
      { label: "Versões e novidades", href: PAGES.versions },
      { label: "Requisitos do sistema", href: `${PAGES.docs}#requisitos` },
    ],
  },
  {
    title: "Ajuda",
    links: [
      { label: "Documentação", href: PAGES.docs },
      { label: "Perguntas frequentes", href: PAGES.faq },
      { label: "Atalhos de teclado", href: `${PAGES.docs}#atalhos` },
      { label: "Reportar um problema", href: NEW_ISSUE_URL },
    ],
  },
  {
    title: "Projeto",
    links: [
      { label: "Código-fonte no GitHub", href: REPO_URL },
      { label: "Todas as versões no GitHub", href: GITHUB_RELEASES_URL },
      { label: "Licença MIT", href: LICENSE_URL },
      { label: "Privacidade", href: PAGES.privacy },
    ],
  },
];

export function Footer() {
  const release = useLatestInstaller();

  return (
    <footer className="border-t border-areia-forte">
      <div className="mx-auto grid max-w-[1200px] grid-cols-2 gap-x-6 gap-y-10 px-5 pt-14 pb-10 sm:px-8 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="col-span-2 flex flex-col gap-4 lg:col-span-1">
          <a href={PAGES.home} className="flex items-center gap-2.5 text-argila no-underline hover:text-argila">
            <Logo width={32} />
            <span className="font-display text-xl font-extrabold tracking-[-0.02em]">DiSpace</span>
          </a>
          <p className="m-0 max-w-[320px] text-[15px] text-argila-media">
            Analisador de espaço em disco para Windows. Gratuito e de código aberto.
          </p>
          {release && (
            <p className="m-0 text-sm text-argila-suave">
              Versão atual:{" "}
              <a href={PAGES.versions} className="font-mono">
                {release.version}
              </a>
            </p>
          )}
        </div>

        {COLUMNS.map((column) => (
          <nav key={column.title} aria-label={column.title} className="flex flex-col gap-3">
            <h2 className="m-0 font-sans text-sm font-semibold text-argila">{column.title}</h2>
            <ul className="m-0 flex list-none flex-col gap-1 p-0 text-[15px]">
              {column.links.map((link) => (
                <li key={link.label}>
                  <a href={link.href} className="inline-block py-1.5 leading-snug text-argila-media no-underline hover:text-destaque-hover hover:underline">
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>

      <div className="border-t border-areia-borda">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-x-6 gap-y-2 px-5 py-6 text-sm text-argila-suave sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-8">
          <span>Um projeto de Mateus Monteiro Mendes · 2026 · Distribuído sob a licença MIT</span>
          <span>Windows é uma marca da Microsoft. O DiSpace não é afiliado à Microsoft.</span>
        </div>
      </div>
    </footer>
  );
}
