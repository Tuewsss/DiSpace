import { useId, type ReactNode } from "react";
import { tr } from "../lib/i18n";
import { stagger, useReveal } from "../lib/reveal";
import { GrowthMock } from "./mock/GrowthMock";
import { KnownMock } from "./mock/KnownMock";
import { SummaryMock } from "./mock/SummaryMock";
import { Snow } from "./Snow";

/**
 * Um bloco da vitrine: a explicação e a tela do app lado a lado; no celular, o texto vem em cima.
 * As colunas têm as mesmas medidas do Hero, para as duas telas ficarem com a mesma largura.
 * Cada bloco é uma faixa com fundo próprio (`background`), diferente do fundo das vizinhas.
 * `reverse` põe a tela à esquerda; quando as colunas viram uma só, o texto continua em cima.
 */
function ShowcaseBlock({
  eyebrow,
  title,
  text,
  background,
  reverse = false,
  children,
}: {
  eyebrow: string;
  title: string;
  text: string;
  background: "bg-papel" | "bg-areia";
  reverse?: boolean;
  children: ReactNode;
}) {
  const ref = useReveal<HTMLDivElement>();
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className={`relative isolate ${background} py-14 sm:py-24`}>
      <Snow />
      <div ref={ref} className={`mx-auto flex max-w-[1200px] flex-wrap items-center gap-10 px-5 sm:gap-14 sm:px-8 ${reverse ? "flex-row-reverse" : ""}`}>
        <div className="flex min-w-0 flex-[1_1_440px] flex-col gap-3 sm:gap-4">
          <span className="reveal-item text-[15px] font-semibold text-destaque-texto" style={stagger(0)}>
            {eyebrow}
          </span>
          <h2 id={titleId} className="reveal-item titulo-secao text-balance" style={stagger(1)}>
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
    </section>
  );
}

/** Vitrine: as telas do app recriadas em HTML, então acompanham o tema e o idioma da página. */
export function Showcase() {
  return (
    <>
      <ShowcaseBlock
        background="bg-papel"
        eyebrow={tr("Resumo", "Summary")}
        title={tr("Entenda o disco de uma olhada.", "Understand your disk at a glance.")}
        text={tr(
          "Terminou a análise, o DiSpace já separa jogos, apps, sistema e seus arquivos, mostra os maiores de cada grupo e diz quanto dá pra liberar agora.",
          "As soon as the scan ends, DiSpace sorts out games, apps, system and your files, shows the largest in each group and tells you how much you can free up now.",
        )}
      >
        <SummaryMock />
      </ShowcaseBlock>
      <ShowcaseBlock
        background="bg-areia"
        reverse
        eyebrow={tr("Jogos e apps", "Games and apps")}
        title={tr("Sabe o que é cada coisa.", "Knows what everything is.")}
        text={tr(
          "O DiSpace reconhece jogos, programas, caches e partes do Windows. Em cada item, avisa se pode limpar, se pede cuidado ou se é melhor não mexer.",
          "DiSpace recognizes games, programs, caches and parts of Windows. For each item, it tells you whether it's safe to clean, needs care or is best left alone.",
        )}
      >
        <KnownMock />
      </ShowcaseBlock>
      <ShowcaseBlock
        background="bg-papel"
        eyebrow={tr("O que cresceu", "What grew")}
        title={tr("Veja o que cresceu.", "See what grew.")}
        text={tr(
          "O disco encheu de novo? O DiSpace compara com a última limpeza e mostra quais pastas aumentaram e quanto.",
          "Disk full again? DiSpace compares it with your last cleanup and shows which folders got bigger, and by how much.",
        )}
      >
        <GrowthMock />
      </ShowcaseBlock>
    </>
  );
}
