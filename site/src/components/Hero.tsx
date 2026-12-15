import { Download } from "lucide-react";
import { REPO_URL } from "../lib/links";
import { AppMockup } from "./AppMockup";

export function Hero() {
  return (
    <section
      id="topo"
      className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-14 px-5 pt-10 pb-20 sm:px-8 sm:pt-14 sm:pb-24"
    >
      <div className="flex min-w-0 flex-[1_1_440px] flex-col gap-6">
        <span className="self-start rounded-full bg-selo-fundo px-3.5 py-1.5 text-sm font-semibold text-selo-texto">
          Analisador de disco para Windows
        </span>
        <h1 className="m-0 text-[clamp(44px,6vw,72px)] leading-[1.02] font-extrabold tracking-[-0.035em]">
          Descubra o que está pesando no seu SSD.
        </h1>
        <p className="m-0 max-w-[520px] text-lg text-argila-media sm:text-xl">
          O DiSpace varre o disco e mostra, num mapa claro, cada pasta e arquivo que ocupa espaço. Sem travar em 99%.
          Sem entrar na mesma pasta duas vezes.
        </p>
        <div className="mt-2 flex flex-wrap gap-3.5">
          <a href="#baixar" className="btn btn-primario px-7 py-4">
            <Download size={20} strokeWidth={2} aria-hidden="true" />
            Baixar para Windows
          </a>
          <a href={REPO_URL} className="btn btn-secundario px-7 py-4">
            Ver no GitHub
          </a>
        </div>
        <span className="text-sm text-argila-suave">
          Gratuito e de código aberto · Windows 10 e 11 (64 bits) · Feito em Rust + Tauri
        </span>
      </div>
      <AppMockup />
    </section>
  );
}
