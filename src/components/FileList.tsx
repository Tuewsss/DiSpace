import { useEffect, useRef, type MouseEvent } from "react";
import type { Children, NodeId, NodeInfo, SkipReason } from "../lib/api";
import { CATEGORY_COLOR, CATEGORY_LABEL, MERGED_COLOR } from "../lib/colors";
import { formatBytes, formatCount, formatDate, formatPercent } from "../lib/format";
import { canEnter } from "../store/scanStore";

const SKIP_ICON: Record<SkipReason, string> = {
  reparsePoint: "🔗",
  accessDenied: "🔒",
  error: "⚠",
};

export const SKIP_HINT: Record<SkipReason, string> = {
  reparsePoint: "Atalho de pasta (junction/link): não é seguido, para não contar nada duas vezes",
  accessDenied: "Sem permissão para listar esta pasta",
  error: "Erro ao ler esta pasta",
};

export function nodeIcon(node: NodeInfo): string {
  if (node.skipReason !== null) return SKIP_ICON[node.skipReason];
  return node.kind === "dir" ? "📁" : "📄";
}

/** Thin color bar with the item's category, the same color as in the treemap. */
export function CategoryBar({ node }: { node: NodeInfo }) {
  const skipped = node.kind === "skipped";
  return (
    <span
      className="h-3 w-1 shrink-0 rounded-sm"
      style={{ background: skipped ? MERGED_COLOR : CATEGORY_COLOR[node.category] }}
      title={skipped ? undefined : CATEGORY_LABEL[node.category]}
    />
  );
}

/**
 * Grid columns that adapt to the panel width (container queries). Without "Em disco":
 * "Arquivos" from @md and "Modificado" from @2xl; with it, each one step later.
 * Every class is written out in full so Tailwind can find it.
 */
function columns(showAllocated: boolean) {
  return showAllocated
    ? {
        grid: "grid grid-cols-[minmax(0,1fr)_5.5rem_6.5rem] @md:grid-cols-[minmax(0,1fr)_5.5rem_5.5rem_6.5rem] @xl:grid-cols-[minmax(0,1fr)_5.5rem_5.5rem_7rem_5rem] @3xl:grid-cols-[minmax(0,1fr)_6rem_6rem_9rem_5.5rem_6rem] items-center gap-3 px-3",
        alloc: "hidden @md:block",
        files: "hidden @xl:block",
        date: "hidden @3xl:block",
      }
    : {
        grid: "grid grid-cols-[minmax(0,1fr)_5.5rem_6.5rem] @md:grid-cols-[minmax(0,1fr)_5.5rem_7rem_5rem] @2xl:grid-cols-[minmax(0,1fr)_6rem_9rem_5.5rem_6rem] items-center gap-3 px-3",
        alloc: "hidden",
        files: "hidden @md:block",
        date: "hidden @2xl:block",
      };
}

/** Size bar plus percentage of the folder on screen. */
export function PercentCell({ size, whole }: { size: number; whole: number }) {
  const pct = whole > 0 ? Math.min(100, (size / whole) * 100) : 0;
  return (
    <span className="flex items-center gap-2">
      <span className="h-1.5 flex-1 overflow-hidden rounded bg-slate-800">
        <span className="block h-full bg-sky-500" style={{ width: `${pct}%` }} />
      </span>
      <span className="w-11 text-right text-xs tabular-nums text-slate-400">
        {formatPercent(size, whole)}
      </span>
    </span>
  );
}

interface Props {
  page: Children;
  /** Size of the folder on screen, for the % column. */
  parentSize: number;
  /** Show the "Em disco" column (only when the scan measured it). */
  showAllocated: boolean;
  selectedId: NodeId | null;
  onSelect: (id: NodeId) => void;
  onEnter: (node: NodeInfo) => void;
  onShowMore: () => void;
  onContextMenu: (node: NodeInfo, e: MouseEvent) => void;
}

/** Children of the current folder, largest first. Click selects; double click or Enter opens. */
export function FileList({
  page,
  parentSize,
  showAllocated,
  selectedId,
  onSelect,
  onEnter,
  onShowMore,
  onContextMenu,
}: Props) {
  const selectedRef = useRef<HTMLLIElement | null>(null);
  useEffect(() => {
    selectedRef.current?.scrollIntoView({ block: "nearest" });
  }, [selectedId]);

  const { items, others } = page;
  const col = columns(showAllocated);

  return (
    <div className="@container flex min-h-0 flex-1 flex-col overflow-hidden">
      <div
        className={`${col.grid} border-b border-slate-800 bg-slate-900 py-2 text-xs uppercase tracking-wider text-slate-500`}
      >
        <span>Nome</span>
        <span className="text-right">Tamanho</span>
        <span className={`${col.alloc} text-right`} title="Espaço real ocupado no disco">
          Em disco
        </span>
        <span>%</span>
        <span className={`${col.files} text-right`}>Arquivos</span>
        <span className={`${col.date} text-right`}>Modificado</span>
      </div>

      {items.length === 0 && others === null ? (
        <p className="p-6 text-center text-sm text-slate-500">Pasta vazia.</p>
      ) : (
        <ul className="min-h-0 flex-1 overflow-auto text-sm">
          {items.map((node) => {
            const selected = node.id === selectedId;
            return (
              <li
                key={node.id}
                ref={selected ? selectedRef : undefined}
                onClick={() => onSelect(node.id)}
                onDoubleClick={() => onEnter(node)}
                onContextMenu={(e) => {
                  onSelect(node.id);
                  onContextMenu(node, e);
                }}
                title={node.skipReason !== null ? SKIP_HINT[node.skipReason] : undefined}
                className={`${col.grid} cursor-default py-1.5 ${
                  selected ? "bg-sky-500/20" : "hover:bg-slate-800/60"
                } ${node.kind === "skipped" ? "text-slate-500" : ""}`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <CategoryBar node={node} />
                  <span className="w-5 shrink-0 text-center">{nodeIcon(node)}</span>
                  <span className="truncate">{node.name}</span>
                  {canEnter(node) && <span className="shrink-0 text-slate-600">›</span>}
                </span>
                <span className="text-right tabular-nums">{formatBytes(node.size)}</span>
                <span className={`${col.alloc} text-right tabular-nums text-slate-400`}>
                  {node.allocated === null ? "" : formatBytes(node.allocated)}
                </span>
                <PercentCell size={node.size} whole={parentSize} />
                <span className={`${col.files} text-right tabular-nums text-slate-400`}>
                  {node.kind === "dir" ? formatCount(node.fileCount) : ""}
                </span>
                <span className={`${col.date} text-right tabular-nums text-slate-500`}>
                  {formatDate(node.modified)}
                </span>
              </li>
            );
          })}

          {others !== null && (
            <li
              onClick={onShowMore}
              title="Mostrar mais itens"
              className={`${col.grid} cursor-pointer py-1.5 text-slate-400 hover:bg-slate-800/60`}
            >
              <span className="flex min-w-0 items-center gap-2">
                <span className="h-3 w-1 shrink-0 rounded-sm" style={{ background: MERGED_COLOR }} />
                <span className="w-5 shrink-0 text-center">⋯</span>
                <span className="truncate italic">
                  outros ({formatCount(others.count)} {others.count === 1 ? "item" : "itens"})
                </span>
              </span>
              <span className="text-right tabular-nums">{formatBytes(others.size)}</span>
              <span className={col.alloc} />
              <PercentCell size={others.size} whole={parentSize} />
              <span className={`${col.files} text-right tabular-nums`}>
                {formatCount(others.fileCount)}
              </span>
              <span className={col.date} />
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
