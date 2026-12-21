import { Download } from "lucide-react";
import { tr } from "../lib/i18n";
import { REPO_URL } from "../lib/links";
import { stagger, useReveal } from "../lib/reveal";
import { AppMockup } from "./AppMockup";

export function Hero() {
  const ref = useReveal<HTMLElement>();

  return (
    <section
      ref={ref}
      id="topo"
      className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-10 px-5 pt-6 pb-14 sm:gap-14 sm:px-8 sm:pt-14 sm:pb-24"
    >
      <div className="flex min-w-0 flex-[1_1_440px] flex-col gap-4 sm:gap-6">
        <span className="reveal-item self-start rounded-full bg-selo-fundo px-3 py-1 text-[13px] font-semibold text-selo-texto sm:px-3.5 sm:py-1.5 sm:text-sm" style={stagger(0)}>
          {tr("Analisador de disco para Windows", "Disk analyzer for Windows")}
        </span>
        <h1
          className="reveal-item m-0 text-[clamp(34px,6vw,72px)] leading-[1.04] font-extrabold tracking-[-0.035em] text-balance"
          style={stagger(1)}
        >
          {tr("Descubra o que está pesando no seu SSD.", "Find out what's filling up your SSD.")}
        </h1>
        {/* Phone: one short sentence; from sm up, the full pitch. */}
        <p className="reveal-item m-0 max-w-[520px] text-base text-argila-media sm:text-xl" style={stagger(2)}>
          <span className="sm:hidden">
            {tr(
              "Veja num mapa claro o que ocupa espaço no seu disco. Sem travar em 99%.",
              "See on a clear map what takes up space on your drive. No getting stuck at 99%.",
            )}
          </span>
          <span className="max-sm:hidden">
            {tr(
              "O DiSpace varre o disco e mostra, num mapa claro, cada pasta e arquivo que ocupa espaço. Sem travar em 99%. Sem entrar na mesma pasta duas vezes.",
              "DiSpace scans your drive and shows every folder and file taking up space on a clear map. No getting stuck at 99%. No counting the same folder twice.",
            )}
          </span>
        </p>
        <div className="reveal-item mt-1 flex gap-2.5 sm:mt-2 sm:flex-wrap sm:gap-3.5" style={stagger(3)}>
          <a href="#baixar" className="btn btn-primario flex-1 px-4 py-3 text-[15px] sm:flex-none sm:px-7 sm:py-4 sm:text-base">
            <Download size={18} strokeWidth={2} aria-hidden="true" />
            <span className="sm:hidden">{tr("Baixar", "Download")}</span>
            <span className="max-sm:hidden">{tr("Baixar para Windows", "Download for Windows")}</span>
          </a>
          <a href={REPO_URL} className="btn btn-secundario flex-1 px-4 py-3 text-[15px] sm:flex-none sm:px-7 sm:py-4 sm:text-base">
            {tr("Ver no GitHub", "View on GitHub")}
          </a>
        </div>
        <ul
          className="reveal-item m-0 flex list-none flex-wrap gap-x-2 gap-y-1 p-0 text-[13px] text-argila-suave sm:text-sm [&>li+li]:before:mr-2 [&>li+li]:before:content-['·']"
          style={stagger(4)}
        >
          <li>{tr("Gratuito e de código aberto", "Free and open source")}</li>
          <li>
            {tr("Windows 10 e 11", "Windows 10 and 11")}
            <span className="max-sm:hidden">{tr(" (64 bits)", " (64-bit)")}</span>
          </li>
          <li className="max-sm:hidden">{tr("Feito em Rust + Tauri", "Built with Rust + Tauri")}</li>
        </ul>
      </div>
      <div className="reveal-item flex min-w-0 flex-[1_1_520px]" data-reveal="zoom" style={stagger(2)}>
        <AppMockup />
      </div>
    </section>
  );
}
