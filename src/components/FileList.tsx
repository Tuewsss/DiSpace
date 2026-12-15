import { useEffect, useRef } from "react";
import type { Children, NodeId, NodeInfo, SkipReason } from "../lib/api";
import { CATEGORY_COLOR, CATEGORY_LABEL, MERGED_COLOR } from "../lib/colors";
import { formatBytes, formatCount, formatDate, formatPercent } from "../lib/format";
import { canEnter } from "../store/scanStore";

const SKIP_ICON: Record<SkipReason, string> = {
  reparsePoint: "🔗",
  accessDenied: "🔒",
  error: "⚠",
};

const SKIP_HINT: Record<SkipReason, string> = {
  reparsePoint: "Atalho de pasta (junction/link): não é seguido, para não contar nada duas vezes",
  accessDenied: "Sem permissão para listar esta pasta",
  error: "Erro ao ler esta pasta",
};

function icon(node: NodeInfo): string {
  if (node.skipReason !== null) return SKIP_ICON[node.skipReason];
  return node.kind === "dir" ? "📁" : "📄";
}

interface Props {
  page: Children;
  /** Size of the folder on screen, for the % column. */
  parentSize: number;
  selectedId: NodeId | null;
  onSelect: (id: NodeId) => void;
  onEnter: (node: NodeInfo) => void;
  onShowMore: () => void;
}

/** Columns adapt to the panel width: "Arquivos" from @md, "Modificado" from @2xl. */
const GRID =
  "grid grid-cols-[minmax(0,1fr)_5.5rem_6.5rem] @md:grid-cols-[minmax(0,1fr)_5.5rem_7rem_5rem] @2xl:grid-cols-[minmax(0,1fr)_6rem_9rem_5.5rem_6rem] items-center gap-3 px-3";
const FILES_COL = "hidden @md:block";
const DATE_COL = "hidden @2xl:block";

/** Children of the current folder, largest first. Click selects; double click or Enter opens. */
export function FileList({ page, parentSize, selectedId, onSelect, onEnter, onShowMore }: Props) {
  const selectedRef = useRef<HTMLLIElement | null>(null);
  useEffect(() => {
    selectedRef.current?.scrollIntoView({ block: "nearest" });
  }, [selectedId]);

  const { items, others } = page;

  return (
    <div className="@container flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-slate-800">
      <div
        className={`${GRID} border-b border-slate-800 bg-slate-900 py-2 text-xs uppercase tracking-wider text-slate-500`}
      >
        <span>Nome</span>
        <span className="text-right">Tamanho</span>
        <span>%</span>
        <span className={`${FILES_COL} text-right`}>Arquivos</span>
        <span className={`${DATE_COL} text-right`}>Modificado</span>
      </div>

      {items.length === 0 && others === null ? (
        <p className="p-6 text-center text-sm text-slate-500">Pasta vazia.</p>
      ) : (
        <ul className="min-h-0 flex-1 overflow-auto text-sm">
          {items.map((node) => {
            const selected = node.id === selectedId;
            const pct = parentSize > 0 ? (node.size / parentSize) * 100 : 0;
            const enterable = canEnter(node);
            return (
              <li
                key={node.id}
                ref={selected ? selectedRef : undefined}
                onClick={() => onSelect(node.id)}
                onDoubleClick={() => onEnter(node)}
                title={node.skipReason !== null ? SKIP_HINT[node.skipReason] : undefined}
                className={`${GRID} cursor-default py-1.5 ${
                  selected ? "bg-sky-500/20" : "hover:bg-slate-800/60"
                } ${node.kind === "skipped" ? "text-slate-500" : ""}`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-3 w-1 shrink-0 rounded-sm"
                    style={{ background: node.kind === "skipped" ? MERGED_COLOR : CATEGORY_COLOR[node.category] }}
                    title={node.kind === "skipped" ? undefined : CATEGORY_LABEL[node.category]}
                  />
                  <span className="w-5 shrink-0 text-center">{icon(node)}</span>
                  <span className="truncate">{node.name}</span>
                  {enterable && <span className="shrink-0 text-slate-600">›</span>}
                </span>
                <span className="text-right tabular-nums">{formatBytes(node.size)}</span>
                <span className="flex items-center gap-2">
                  <span className="h-1.5 flex-1 overflow-hidden rounded bg-slate-800">
                    <span className="block h-full bg-sky-500" style={{ width: `${pct}%` }} />
                  </span>
                  <span className="w-11 text-right text-xs tabular-nums text-slate-400">
                    {formatPercent(node.size, parentSize)}
                  </span>
                </span>
                <span className={`${FILES_COL} text-right tabular-nums text-slate-400`}>
                  {node.kind === "dir" ? formatCount(node.fileCount) : ""}
                </span>
                <span className={`${DATE_COL} text-right tabular-nums text-slate-500`}>
                  {formatDate(node.modified)}
                </span>
              </li>
            );
          })}

          {others !== null && (
            <li
              onClick={onShowMore}
              title="Mostrar mais itens"
              className={`${GRID} cursor-pointer py-1.5 text-slate-400 hover:bg-slate-800/60`}
            >
              <span className="flex min-w-0 items-center gap-2">
                <span className="h-3 w-1 shrink-0 rounded-sm" style={{ background: MERGED_COLOR }} />
                <span className="w-5 shrink-0 text-center">⋯</span>
                <span className="truncate italic">
                  outros ({formatCount(others.count)} {others.count === 1 ? "item" : "itens"})
                </span>
              </span>
              <span className="text-right tabular-nums">{formatBytes(others.size)}</span>
              <span className="text-right text-xs tabular-nums">
                {formatPercent(others.size, parentSize)}
              </span>
              <span className={`${FILES_COL} text-right tabular-nums`}>{formatCount(others.fileCount)}</span>
              <span className={DATE_COL} />
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
