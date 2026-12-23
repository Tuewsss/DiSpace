import type { ReactNode } from "react";
import { tr } from "../lib/i18n";
import { stagger, useReveal } from "../lib/reveal";
import { SummaryMock } from "./mock/SummaryMock";

/**
 * Um bloco da vitrine: a explicação e a tela do app lado a lado; no celular, o texto vem em cima.
 * As colunas têm as mesmas medidas do Hero, para as duas telas ficarem com a mesma largura.
 */
function ShowcaseBlock({ eyebrow, title, text, children }: { eyebrow: string; title: string; text: string; children: ReactNode }) {
  const ref = useReveal<HTMLDivElement>();
  return (
    <div ref={ref} className="flex flex-wrap items-center gap-10 sm:gap-14">
      <div className="flex min-w-0 flex-[1_1_440px] flex-col gap-3 sm:gap-4">
        <span className="reveal-item text-[15px] font-semibold text-destaque-texto" style={stagger(0)}>
          {eyebrow}
        </span>
        <h2 className="reveal-item titulo-secao text-balance" style={stagger(1)}>
          {title}
        </h2>
        <p className="reveal-item m-0 max-w-[460px] text-base text-argila-media sm:text-lg" style={stagger(2)}>
          {text}
        </p>
      </div>
      <div className="reveal-item flex min-w-0 flex-[1_1_520px]" data-reveal="zoom" style={stagger(2)}>
        {children}
      </div>
    </div>
  );
}

/** Vitrine: as telas do app recriadas em HTML, então acompanham o tema e o idioma da página. */
export function Showcase() {
  return (
    <section aria-label={tr("O app por dentro", "Inside the app")} className="bg-areia py-14 sm:py-24">
      <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
        <ShowcaseBlock
          eyebrow={tr("Resumo", "Summary")}
          title={tr("Entenda o disco de uma olhada.", "Understand your disk at a glance.")}
          text={tr(
            "Terminou a análise, o DiSpace já separa jogos, apps, sistema e seus arquivos, mostra os maiores de cada grupo e diz quanto dá pra liberar agora.",
            "As soon as the scan ends, DiSpace sorts out games, apps, system and your files, shows the largest in each group and tells you how much you can free up now.",
          )}
        >
          <SummaryMock />
        </ShowcaseBlock>
      </div>
    </section>
  );
}
