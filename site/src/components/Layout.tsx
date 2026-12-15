import type { ReactNode } from "react";
import type { PageKey } from "../lib/links";
import { Footer } from "./Footer";
import { Header } from "./Header";

/** Header, main content and footer shared by every page. */
export function Layout({ current, children }: { current: PageKey; children: ReactNode }) {
  return (
    <>
      <a
        href="#conteudo"
        className="sr-only z-50 rounded-xl bg-argila px-4 py-3 text-creme-logo focus:not-sr-only focus:fixed focus:top-3 focus:left-3 hover:text-creme-logo"
      >
        Pular para o conteúdo
      </a>
      <Header current={current} />
      <main id="conteudo">{children}</main>
      <Footer />
    </>
  );
}

/** Top of an inner page (docs, versions, privacy): eyebrow, title and lead paragraph. */
export function PageIntro({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-4 px-5 pt-8 pb-12 sm:px-8 sm:pt-12">
      <span className="text-[15px] font-semibold text-destaque-texto">{eyebrow}</span>
      <h1 className="m-0 max-w-[820px] text-[clamp(38px,5vw,56px)] leading-[1.05] font-extrabold tracking-[-0.03em]">
        {title}
      </h1>
      {children && <div className="max-w-[680px] text-lg text-argila-media">{children}</div>}
    </div>
  );
}
