import { tr } from "../lib/i18n";
import { GITHUB_RELEASES_URL, LICENSE_URL, NEW_ISSUE_URL, PAGES, REPO_URL } from "../lib/links";
import { useLatestInstaller } from "../lib/release";
import { Logo } from "./Logo";

const COLUMNS: { title: string; links: { label: string; href: string }[] }[] = [
  {
    title: tr("Produto", "Product"),
    links: [
      { label: tr("Recursos", "Features"), href: PAGES.features },
      { label: "Download", href: PAGES.download },
      // The docs and versions pages are only in Portuguese: the English labels say so.
      { label: tr("Versões e novidades", "Release notes (Portuguese)"), href: PAGES.versions },
      { label: tr("Requisitos do sistema", "System requirements (Portuguese)"), href: `${PAGES.docs}#requisitos` },
    ],
  },
  {
    title: tr("Ajuda", "Help"),
    links: [
      { label: tr("Documentação", "Documentation (Portuguese)"), href: PAGES.docs },
      { label: tr("Perguntas frequentes", "FAQ"), href: PAGES.faq },
      { label: tr("Atalhos de teclado", "Keyboard shortcuts (Portuguese)"), href: `${PAGES.docs}#atalhos` },
      { label: tr("Reportar um problema", "Report a problem"), href: NEW_ISSUE_URL },
    ],
  },
  {
    title: tr("Projeto", "Project"),
    links: [
      { label: tr("Código-fonte no GitHub", "Source code on GitHub"), href: REPO_URL },
      { label: tr("Todas as versões no GitHub", "All releases on GitHub"), href: GITHUB_RELEASES_URL },
      { label: tr("Licença MIT", "MIT License"), href: LICENSE_URL },
      { label: tr("Privacidade", "Privacy"), href: PAGES.privacy },
    ],
  },
];

export function Footer() {
  const release = useLatestInstaller();

  return (
    <footer className="border-t border-areia-forte">
      <div className="mx-auto grid max-w-[1200px] grid-cols-2 gap-x-6 gap-y-5 px-5 pt-8 pb-6 sm:gap-y-10 sm:px-8 sm:pt-14 sm:pb-10 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="col-span-2 flex flex-col gap-4 lg:col-span-1">
          <div className="flex items-center justify-between gap-3">
            <a href={PAGES.home} className="flex min-h-11 items-center gap-2.5 text-argila no-underline hover:text-argila">
              <Logo width={32} className="h-auto w-7 sm:w-8" />
              <span className="font-display text-lg font-extrabold tracking-[-0.02em] sm:text-xl">DiSpace</span>
            </a>
            {release && (
              <a href={PAGES.versions} className="group flex min-h-11 items-center no-underline sm:hidden">
                <span className="rounded-lg bg-pilula px-2.5 py-1 font-mono text-xs text-argila">{release.version}</span>
              </a>
            )}
          </div>
          <p className="m-0 max-w-[320px] text-[15px] text-argila-media max-sm:hidden">
            {tr(
              "Analisador de espaço em disco para Windows. Gratuito e de código aberto.",
              "Disk space analyzer for Windows. Free and open source.",
            )}
          </p>
          {release && (
            <p className="m-0 text-sm text-argila-suave max-sm:hidden">
              {tr("Versão atual:", "Current version:")}{" "}
              <a href={PAGES.versions} className="font-mono">
                {release.version}
              </a>
            </p>
          )}
        </div>

        {/* Phone: each column folds into a line that opens on tap. */}
        <div className="col-span-2 flex flex-col sm:hidden">
          {COLUMNS.map((column) => (
            <details key={column.title} className="faq group border-t border-areia-borda last:border-b">
              <summary className="flex cursor-pointer list-none items-center justify-between py-3 text-[15px] font-semibold text-argila [&::-webkit-details-marker]:hidden">
                {column.title}
                <span
                  aria-hidden="true"
                  className="font-mono text-lg text-destaque-texto transition-[rotate] duration-300 group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <nav aria-label={column.title}>
                <ul className="m-0 flex list-none flex-col p-0 pb-2 text-[15px]">
                  {column.links.map((link) => (
                    <li key={link.label}>
                      <a href={link.href} className="flex min-h-11 items-center text-argila-media no-underline hover:text-destaque-hover">
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            </details>
          ))}
        </div>

        {COLUMNS.map((column) => (
          <nav key={column.title} aria-label={column.title} className="flex flex-col gap-3 max-sm:hidden">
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
        <div className="mx-auto flex max-w-[1200px] flex-col gap-x-6 gap-y-1 px-5 py-4 text-xs text-argila-suave sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-y-2 sm:px-8 sm:py-6 sm:text-sm">
          <span className="sm:hidden">
            {tr("© 2026 Mateus Monteiro Mendes · Licença MIT", "© 2026 Mateus Monteiro Mendes · MIT License")}
          </span>
          <span className="max-sm:hidden">
            {tr(
              "Um projeto de Mateus Monteiro Mendes · 2026 · Distribuído sob a licença MIT",
              "A project by Mateus Monteiro Mendes · 2026 · Released under the MIT License",
            )}
          </span>
          <span>
            {tr(
              "Windows é uma marca da Microsoft. O DiSpace não é afiliado à Microsoft.",
              "Windows is a trademark of Microsoft. DiSpace is not affiliated with Microsoft.",
            )}
          </span>
        </div>
      </div>
    </footer>
  );
}
