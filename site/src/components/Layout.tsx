import type { ReactNode } from "react";
import { tr } from "../lib/i18n";
import { useLanguageArrival } from "../lib/languageSwitch";
import type { PageKey } from "../lib/links";
import { stagger, useReveal } from "../lib/reveal";
import { Footer } from "./Footer";
import { Header } from "./Header";

/** Header, main content and footer shared by every page. */
export function Layout({ current, children }: { current: PageKey; children: ReactNode }) {
  useLanguageArrival();
  return (
    <>
      <a
        href="#conteudo"
        className="sr-only z-50 rounded-xl bg-argila px-4 py-3 text-papel focus:not-sr-only focus:fixed focus:top-3 focus:left-3 hover:text-papel"
      >
        {tr("Pular para o conteúdo", "Skip to content")}
      </a>
      <Header current={current} />
      <main id="conteudo">{children}</main>
      <Footer />
    </>
  );
}

/** Top of an inner page (docs, versions, privacy): eyebrow, title and lead paragraph. */
export function PageIntro({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  const ref = useReveal<HTMLDivElement>();
  return (
    <div ref={ref} className="mx-auto flex max-w-[1200px] flex-col gap-4 px-5 pt-6 pb-10 sm:px-8 sm:pt-12 sm:pb-12">
      <span className="reveal-item text-[15px] font-semibold text-destaque-texto" style={stagger(0)}>
        {eyebrow}
      </span>
      <h1
        className="reveal-item m-0 max-w-[820px] text-[clamp(34px,5vw,56px)] leading-[1.08] font-extrabold tracking-[-0.03em] text-balance"
        style={stagger(1)}
      >
        {title}
      </h1>
      {children && (
        <div className="reveal-item max-w-[680px] text-lg text-argila-media" style={stagger(2)}>
          {children}
        </div>
      )}
    </div>
  );
}
