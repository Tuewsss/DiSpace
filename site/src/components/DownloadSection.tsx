import { Download } from "lucide-react";
import { GITHUB_LATEST_URL, PAGES } from "../lib/links";
import { formatDate, formatSize, useLatestInstaller } from "../lib/release";
import { stagger, useReveal } from "../lib/reveal";
import { Logo } from "./Logo";

/** Platforms on the roadmap: listed honestly, with no download button and no date. */
const PLANNED = ["macOS", "Linux"];

export function DownloadSection() {
  const ref = useReveal<HTMLElement>();
  const release = useLatestInstaller();
  const label = release ? `Baixar ${release.version} para Windows` : "Baixar para Windows";
  const details = [
    "Windows 10 e 11",
    "64 bits",
    release?.installer ? formatSize(release.installer.size) : null,
    release?.publishedAt ? `publicada em ${formatDate(release.publishedAt)}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <section ref={ref} id="baixar" aria-labelledby="baixar-titulo" className="px-4 py-20 sm:px-8 sm:py-24">
      <div
        className="reveal-item mx-auto flex max-w-[1200px] flex-wrap items-center gap-8 rounded-[28px] bg-argila-escura px-6 py-12 text-creme-logo sm:gap-12 sm:rounded-[32px] sm:px-12 sm:py-16"
        data-reveal="zoom"
      >
        <Logo
          tone="creme"
          width={160}
          alt="Logo do DiSpace"
          className="reveal-item h-auto w-[88px] flex-none sm:w-[160px]"
          style={stagger(2)}
        />
        <div className="flex min-w-0 flex-[1_1_360px] flex-col gap-4">
          <h2 id="baixar-titulo" className="reveal-item titulo-secao text-balance" style={stagger(3)}>
            Pronto pra arrumar o disco?
          </h2>
          <p className="reveal-item m-0 text-lg text-escuro-texto" style={stagger(4)}>
            Baixe o DiSpace e descubra em instantes pra onde foi o seu espaço.
          </p>
          <div className="reveal-item mt-2 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4" style={stagger(5)}>
            <a href={release?.installer?.url ?? GITHUB_LATEST_URL} className="btn btn-claro px-6 py-4 sm:px-7">
              <Download size={20} strokeWidth={2} aria-hidden="true" />
              {label}
            </a>
            <span className="text-sm text-escuro-legenda">{details}</span>
          </div>

          <ul className="m-0 flex list-none flex-wrap gap-x-6 gap-y-1 p-0 text-sm text-escuro-legenda">
            <li>
              <span className="font-semibold text-escuro-texto">Windows</span> · disponível
            </li>
            {PLANNED.map((name) => (
              <li key={name}>
                <span className="font-semibold text-escuro-texto">{name}</span> · em breve
              </li>
            ))}
          </ul>

          <p className="m-0 max-w-[600px] text-sm text-escuro-legenda">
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
        </div>
      </div>
    </section>
  );
}
