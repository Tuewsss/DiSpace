import { Download } from "lucide-react";
import { countDownload } from "../lib/downloads";
import { LANG, tr } from "../lib/i18n";
import { GITHUB_LATEST_URL, PAGES } from "../lib/links";
import { formatDate, formatSize, useLatestInstaller } from "../lib/release";
import { stagger, useReveal } from "../lib/reveal";
import { Logo } from "./Logo";
import { Snow } from "./Snow";

/** Platforms on the roadmap: listed honestly, with no download button and no date. */
const PLANNED = ["macOS", "Linux"];

export function DownloadSection() {
  const ref = useReveal<HTMLElement>();
  const release = useLatestInstaller();
  const label = release
    ? tr(`Baixar ${release.version} para Windows`, `Download ${release.version} for Windows`)
    : tr("Baixar para Windows", "Download for Windows");
  const details = [
    tr("Windows 10 e 11", "Windows 10 and 11"),
    tr("64 bits", "64-bit"),
    release?.installer ? formatSize(release.installer.size) : null,
    release?.publishedAt ? tr(`publicada em ${formatDate(release.publishedAt)}`, `released ${formatDate(release.publishedAt)}`) : null,
  ]
    .filter(Boolean)
    .join(" · ");
  // Phone: the version moves out of the button into this short line, and the date is left out.
  const shortDetails = [
    release ? release.version : null,
    tr("Windows 10 e 11", "Windows 10 and 11"),
    release?.installer ? formatSize(release.installer.size) : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <section ref={ref} id="baixar" aria-labelledby="baixar-titulo" className="relative isolate px-4 py-14 sm:px-8 sm:py-24">
      <Snow />
      <div
        data-neve
        className="reveal-item mx-auto flex max-w-[1200px] flex-wrap items-center gap-5 rounded-[24px] bg-argila-escura px-5 py-7 text-creme-logo sm:gap-12 sm:rounded-[32px] sm:px-12 sm:py-16"
        data-reveal="zoom"
      >
        <Logo
          tone="creme"
          width={160}
          alt={tr("Logo do DiSpace", "DiSpace logo")}
          className="reveal-item h-auto w-14 flex-none sm:w-[160px]"
          style={stagger(2)}
        />
        <div className="flex min-w-0 flex-[1_1_360px] flex-col gap-3 sm:gap-4">
          <h2 id="baixar-titulo" className="reveal-item titulo-secao text-balance" style={stagger(3)}>
            {tr("Pronto pra arrumar o disco?", "Ready to tidy up your drive?")}
          </h2>
          <p className="reveal-item m-0 text-lg text-escuro-texto max-sm:hidden" style={stagger(4)}>
            {tr(
              "Baixe o DiSpace e descubra em instantes pra onde foi o seu espaço.",
              "Download DiSpace and find out in moments where your space went.",
            )}
          </p>
          <div className="reveal-item mt-1 flex flex-col gap-2 sm:mt-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4" style={stagger(5)}>
            <a
              href={release?.installer?.url ?? GITHUB_LATEST_URL}
              onClick={release?.installer ? countDownload : undefined}
              className="btn btn-claro px-5 py-3 text-[15px] sm:px-7 sm:py-4 sm:text-base"
            >
              <Download size={18} strokeWidth={2} aria-hidden="true" />
              <span className="sm:hidden">{tr("Baixar para Windows", "Download for Windows")}</span>
              <span className="max-sm:hidden">{label}</span>
            </a>
            <span className="text-center text-[13px] text-escuro-legenda sm:hidden">{shortDetails}</span>
            <span className="text-sm text-escuro-legenda max-sm:hidden">{details}</span>
          </div>

          <SmartScreenTip />

          <ul className="m-0 flex list-none flex-wrap gap-x-6 gap-y-1 p-0 text-sm text-escuro-legenda max-sm:hidden">
            <li>
              <span className="font-semibold text-escuro-texto">Windows</span> · {tr("disponível", "available")}
            </li>
            {PLANNED.map((name) => (
              <li key={name}>
                <span className="font-semibold text-escuro-texto">{name}</span> · {tr("em breve", "coming soon")}
              </li>
            ))}
          </ul>

          {LANG === "en" ? (
            <p className="m-0 max-w-[600px] text-sm text-escuro-legenda max-sm:hidden">
              The app is available in English. The installer does not have a digital signature yet, so Windows may
              show a SmartScreen warning. If it does, click{" "}
              <strong className="font-semibold text-escuro-texto">More info</strong> and then{" "}
              <strong className="font-semibold text-escuro-texto">Run anyway</strong>.{" "}
              <a href={`${PAGES.docs}#instalacao`} className="text-botao-claro underline hover:text-creme-logo">
                Installation guide
              </a>{" "}
              ·{" "}
              <a href={PAGES.versions} className="text-botao-claro underline hover:text-creme-logo">
                Release notes
              </a>{" "}
              (in Portuguese)
            </p>
          ) : (
            <p className="m-0 max-w-[600px] text-sm text-escuro-legenda max-sm:hidden">
              O instalador ainda não tem assinatura digital, então o Windows pode mostrar um aviso do SmartScreen. Se
              aparecer, clique em <strong className="font-semibold text-escuro-texto">Mais informações</strong> e depois
              em <strong className="font-semibold text-escuro-texto">Executar assim mesmo</strong>.{" "}
              <a href={`${PAGES.docs}#instalacao`} className="text-botao-claro underline hover:text-creme-logo">
                Guia de instalação
              </a>{" "}
              ·{" "}
              <a href={PAGES.versions} className="text-botao-claro underline hover:text-creme-logo">
                Notas da versão
              </a>
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

/** Phone only: the SmartScreen note folded into a line that opens on tap, like the FAQ. */
function SmartScreenTip() {
  const linkClass = "text-botao-claro underline hover:text-creme-logo";
  return (
    <details className="faq group border-t border-escuro-legenda/25 pt-1 sm:hidden">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 py-2 text-[14px] font-semibold text-escuro-texto [&::-webkit-details-marker]:hidden">
        {tr("O Windows mostrou um aviso?", "Did Windows show a warning?")}
        <span
          aria-hidden="true"
          className="font-mono text-lg text-botao-claro transition-[rotate] duration-300 group-open:rotate-45"
        >
          +
        </span>
      </summary>
      <p className="m-0 pb-2 text-[13px] leading-relaxed text-escuro-legenda">
        {LANG === "en" ? (
          <>
            The installer is not signed yet. Click <strong className="font-semibold text-escuro-texto">More info</strong>{" "}
            and then <strong className="font-semibold text-escuro-texto">Run anyway</strong>.{" "}
            <a href={`${PAGES.docs}#instalacao`} className={linkClass}>
              Installation guide
            </a>{" "}
            (in Portuguese)
          </>
        ) : (
          <>
            O instalador ainda não tem assinatura digital. Clique em{" "}
            <strong className="font-semibold text-escuro-texto">Mais informações</strong> e depois em{" "}
            <strong className="font-semibold text-escuro-texto">Executar assim mesmo</strong>.{" "}
            <a href={`${PAGES.docs}#instalacao`} className={linkClass}>
              Guia de instalação
            </a>
          </>
        )}
      </p>
    </details>
  );
}
