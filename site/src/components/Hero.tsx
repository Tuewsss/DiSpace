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
      className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-12 px-5 pt-8 pb-20 sm:gap-14 sm:px-8 sm:pt-14 sm:pb-24"
    >
      <div className="flex min-w-0 flex-[1_1_440px] flex-col gap-5 sm:gap-6">
        <span className="reveal-item self-start rounded-full bg-selo-fundo px-3.5 py-1.5 text-sm font-semibold text-selo-texto" style={stagger(0)}>
          {tr("Analisador de disco para Windows", "Disk analyzer for Windows")}
        </span>
        <h1
          className="reveal-item m-0 text-[clamp(40px,6vw,72px)] leading-[1.04] font-extrabold tracking-[-0.035em] text-balance"
          style={stagger(1)}
        >
          {tr("Descubra o que está pesando no seu SSD.", "Find out what's filling up your SSD.")}
        </h1>
        <p className="reveal-item m-0 max-w-[520px] text-lg text-argila-media sm:text-xl" style={stagger(2)}>
          {tr(
            "O DiSpace varre o disco e mostra, num mapa claro, cada pasta e arquivo que ocupa espaço. Sem travar em 99%. Sem entrar na mesma pasta duas vezes.",
            "DiSpace scans your drive and shows every folder and file taking up space on a clear map. No getting stuck at 99%. No counting the same folder twice.",
          )}
        </p>
        <div className="reveal-item mt-2 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:gap-3.5" style={stagger(3)}>
          <a href="#baixar" className="btn btn-primario px-7 py-4">
            <Download size={20} strokeWidth={2} aria-hidden="true" />
            {tr("Baixar para Windows", "Download for Windows")}
          </a>
          <a href={REPO_URL} className="btn btn-secundario px-7 py-4">
            {tr("Ver no GitHub", "View on GitHub")}
          </a>
        </div>
        <ul
          className="reveal-item m-0 flex list-none flex-wrap gap-x-2 gap-y-1 p-0 text-sm text-argila-suave [&>li+li]:before:mr-2 [&>li+li]:before:content-['·']"
          style={stagger(4)}
        >
          <li>{tr("Gratuito e de código aberto", "Free and open source")}</li>
          <li>{tr("Windows 10 e 11 (64 bits)", "Windows 10 and 11 (64-bit)")}</li>
          <li>{tr("Feito em Rust + Tauri", "Built with Rust + Tauri")}</li>
        </ul>
      </div>
      <div className="reveal-item flex min-w-0 flex-[1_1_520px]" data-reveal="zoom" style={stagger(2)}>
        <AppMockup />
      </div>
    </section>
  );
}
