import { Folder, History } from "lucide-react";
import { tr } from "../../lib/i18n";
import { formatGb } from "../../lib/mockDisk";
import { GROWTH_ITEMS, GROWTH_TOTAL } from "../../lib/mockGrowth";
import { MockCard } from "./MockCard";

/** O cartão "Desde a última limpeza" do Resumo, já aberto, redesenhado em HTML. */
export function GrowthMock() {
  return (
    <MockCard
      label={tr("O que cresceu no disco, com dados de exemplo", "What grew on the disk, with example data")}
      note={tr("Os dados são de exemplo.", "The data is just an example.")}
    >
      <div className="flex items-center justify-between gap-3 pb-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <History size={18} strokeWidth={2} aria-hidden="true" className="flex-none text-argila-media" />
          <div className="min-w-0 leading-snug">
            <span className="block font-semibold">{tr("Desde a última limpeza", "Since the last cleanup")}</span>
            <span className="block text-xs text-argila-suave">{tr("há 3 semanas", "3 weeks ago")}</span>
          </div>
        </div>
        <span className="flex-none rounded-[10px] bg-selo-fundo px-2.5 py-1 font-mono text-base text-selo-texto">+{formatGb(GROWTH_TOTAL)}</span>
      </div>
      <ul className="m-0 flex list-none flex-col p-0">
        {GROWTH_ITEMS.map(({ name, parent, before, now }) => (
          <li key={name} className="flex items-center gap-3 border-t border-areia py-2.5">
            <Folder size={18} strokeWidth={2} aria-hidden="true" className="flex-none text-argila-media" />
            <div className="min-w-0 flex-1 leading-snug">
              <span className="block truncate text-[15px] font-semibold">{name}</span>
              <span className="block truncate font-mono text-xs text-argila-suave">{parent}</span>
            </div>
            <div className="flex flex-none flex-col items-end leading-snug">
              <span className="font-mono text-[15px] text-selo-texto">+{formatGb(now - before)}</span>
              <span className="font-mono text-xs text-argila-suave">
                {formatGb(before)} → {formatGb(now)}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </MockCard>
  );
}
