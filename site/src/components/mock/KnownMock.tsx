import { Check, Lock, TriangleAlert, type LucideIcon } from "lucide-react";
import { tr } from "../../lib/i18n";
import { formatGb } from "../../lib/mockDisk";
import { KNOWN_ITEMS, type KnownItem, type Safety } from "../../lib/mockKnown";
import { MockCard } from "./MockCard";

/** Cada marcação tem ícone e texto, para não depender só da cor. */
const SAFETY: Record<Safety, { icon: LucideIcon; label: string; colors: string }> = {
  safe: { icon: Check, label: tr("Pode limpar", "Safe to clean"), colors: "bg-ocre-fundo text-ocre-texto" },
  caution: { icon: TriangleAlert, label: tr("Cuidado", "Careful"), colors: "bg-selo-fundo text-selo-texto" },
  keep: { icon: Lock, label: tr("Não mexer", "Don't touch"), colors: "bg-selo-rosa-fundo text-destaque-texto" },
};

/** A aba Jogos e apps do app redesenhada em HTML. Inicial no lugar do ícone: nada de marcas reais. */
export function KnownMock() {
  return (
    <MockCard
      label={tr("Lista de jogos e apps do DiSpace, com dados de exemplo", "DiSpace games and apps list, with example data")}
      note={tr("Alguns itens da lista. Os dados são de exemplo.", "Some of the items in the list. The data is just an example.")}
    >
      <div className="flex items-baseline justify-between gap-3 pb-2">
        <span className="font-display text-xl leading-tight font-extrabold tracking-[-0.02em]">{tr("Jogos e apps", "Games and apps")}</span>
        <span className="text-[13px] text-argila-suave">{tr("em toda a análise", "in the whole scan")}</span>
      </div>
      <ul className="m-0 flex list-none flex-col p-0">
        {KNOWN_ITEMS.map((item) => (
          <KnownRow key={item.name} item={item} />
        ))}
      </ul>
    </MockCard>
  );
}

function KnownRow({ item }: { item: KnownItem }) {
  const { icon: Icon, label, colors } = SAFETY[item.safety];
  return (
    <li className="flex items-center gap-3 border-t border-areia py-2.5">
      <span
        aria-hidden="true"
        className={`flex size-9 flex-none items-center justify-center rounded-[10px] font-display text-base font-extrabold ${item.color}`}
      >
        {item.name[0]}
      </span>
      <div className="min-w-0 flex-1 leading-snug">
        <div className="flex min-w-0 items-center gap-2">
          <span className="min-w-0 truncate text-[15px] font-semibold">{item.name}</span>
          <span className="flex-none rounded-md bg-areia px-1.5 text-[11px] font-semibold text-argila-media max-sm:hidden">{item.tag}</span>
        </div>
        <span className={`block truncate text-xs text-argila-suave ${item.isPath ? "font-mono" : ""}`}>{item.detail}</span>
      </div>
      <div className="flex flex-none flex-col items-end gap-1">
        <span className="font-mono text-[13px] leading-none">{formatGb(item.size)}</span>
        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${colors}`}>
          <Icon size={11} strokeWidth={2.5} aria-hidden="true" />
          {label}
        </span>
      </div>
    </li>
  );
}
