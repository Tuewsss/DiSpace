import { Sparkles } from "lucide-react";
import { tr } from "../../lib/i18n";
import { formatGb } from "../../lib/mockDisk";
import { FREEABLE, SUMMARY_PARTS, SUMMARY_TOTAL, type SummaryPart } from "../../lib/mockSummary";
import { Snow } from "../Snow";
import { MockCard } from "./MockCard";

/** Parte do disco em %, como o app mostra. */
function share(size: number): string {
  return `${Math.round((size / SUMMARY_TOTAL) * 100)}%`;
}

/** A aba Resumo do app redesenhada em HTML, com o disco de exemplo. Só para olhar: nada é clicável. */
export function SummaryMock() {
  return (
    <MockCard
      label={tr("Tela de Resumo do DiSpace, com dados de exemplo", "DiSpace Summary screen, with example data")}
      note={tr("Os dados são de exemplo.", "The data is just an example.")}
    >
      {/* A neve da faixa passa por trás do cartão; esta se junta nos cartões de dentro, sem cair sobre os números. */}
      <div className="relative isolate">
        <Snow falling={false} />
        <div className="flex items-baseline justify-between gap-3">
          <span className="font-display text-2xl leading-tight font-extrabold tracking-[-0.02em]">{formatGb(SUMMARY_TOTAL)}</span>
          <span className="text-[13px] text-argila-suave">{tr("em toda a análise", "in the whole scan")}</span>
        </div>

        {/* O trecho vazio no fim da barra são os caches, que têm o cartão próprio logo abaixo. */}
        <div aria-hidden="true" className="mt-3 h-3.5 overflow-hidden rounded-full bg-areia">
          <div className="barra-cresce flex h-full gap-[2px]">
            {SUMMARY_PARTS.map((part) => (
              <span key={part.id} className={`h-full ${part.color}`} style={{ width: `${(part.size / SUMMARY_TOTAL) * 100}%` }} />
            ))}
          </div>
        </div>

        <div data-neve className="mt-4 flex items-start gap-3 rounded-[14px] bg-selo-fundo px-4 py-3 text-selo-texto">
          <Sparkles size={18} strokeWidth={2} aria-hidden="true" className="mt-1 flex-none" />
          <div className="min-w-0">
            <p className="m-0 font-display text-[17px] leading-snug font-extrabold">
              {tr(`Dá para liberar ${formatGb(FREEABLE.size)} agora`, `You can free ${formatGb(FREEABLE.size)} now`)}
            </p>
            <p className="m-0 text-[13px] leading-snug">
              {tr(`${FREEABLE.count} caches que os programas recriam.`, `${FREEABLE.count} caches the programs recreate.`)}
            </p>
          </div>
        </div>

        <ul className="m-0 mt-2.5 grid list-none grid-cols-2 gap-2.5 p-0">
          {SUMMARY_PARTS.map((part) => (
            <PartCard key={part.id} part={part} />
          ))}
        </ul>
      </div>
    </MockCard>
  );
}

function PartCard({ part }: { part: SummaryPart }) {
  // "Outros" não tem lista: ocupa a última linha inteira, com o tamanho na ponta.
  const wide = part.top.length === 0;
  return (
    <li
      data-neve
      className={`flex min-w-0 rounded-[14px] border border-areia-borda bg-papel-claro px-3 py-2.5 sm:px-3.5 sm:py-3 ${wide ? "col-span-2 items-center justify-between gap-3" : "flex-col"}`}
    >
      <div className={`flex min-w-0 flex-wrap items-center justify-between gap-x-2 ${wide ? "flex-1" : ""}`}>
        <span className="flex min-w-0 items-center gap-2 text-[15px] font-semibold">
          <span aria-hidden="true" className={`size-2.5 flex-none rounded-[3px] ${part.color}`} />
          {part.title}
        </span>
        <span className="font-mono text-[13px] whitespace-nowrap">{formatGb(part.size)}</span>
      </div>
      <span className="text-xs text-argila-suave">
        {part.count && `${part.count} · `}
        {share(part.size)}
      </span>
      {/* No celular ficam só os totais; os três maiores aparecem a partir de sm. */}
      {!wide && (
        <ul className="m-0 mt-2 flex list-none flex-col gap-1 border-t border-areia p-0 pt-2 max-sm:hidden">
          {part.top.map((item) => (
            <li key={item.name} className="flex items-baseline justify-between gap-2 text-[13px] leading-snug">
              <span className="min-w-0 truncate text-argila-media">{item.name}</span>
              <span className="flex-none font-mono text-xs text-argila-suave">{formatGb(item.size)}</span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
