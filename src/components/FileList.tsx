import { useEffect, useRef, type MouseEvent, type ReactNode } from "react";
import { ChevronRight, Link2, Lock, TriangleAlert, type LucideIcon } from "lucide-react";
import type { Children, NodeId, NodeInfo, SkipReason } from "../lib/api";
import { CATEGORY_COLOR, CATEGORY_LABEL, MERGED_COLOR } from "../lib/colors";
import { formatBytes, formatCount, formatDate, formatPercent } from "../lib/format";
import { canEnter } from "../store/scanStore";

const SKIP_ICON: Record<SkipReason, string> = {
  reparsePoint: "🔗",
  accessDenied: "🔒",
  error: "⚠",
};

const SKIP_LUCIDE: Record<SkipReason, LucideIcon> = {
  reparsePoint: Link2,
  accessDenied: Lock,
  error: TriangleAlert,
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

/** Size bar plus percentage of the folder on screen. */
export function PercentCell({ size, whole }: { size: number; whole: number }) {
  const pct = whole > 0 ? Math.min(100, (size / whole) * 100) : 0;
  return (
    <span className="flex items-center gap-2">
      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-areia">
        <span className="block h-full rounded-full bg-destaque" style={{ width: `${pct}%` }} />
      </span>
      <span className="w-11 text-right font-mono text-xs text-argila-suave">{formatPercent(size, whole)}</span>
    </span>
  );
}

/** Hover text of a row: what the row alone does not show. */
function rowHint(node: NodeInfo, showAllocated: boolean): string {
  const lines: string[] = [];
  if (node.skipReason !== null) lines.push(SKIP_HINT[node.skipReason]);
  else lines.push(node.kind === "dir" ? `Pasta · ${CATEGORY_LABEL[node.category]}` : CATEGORY_LABEL[node.category]);
  if (showAllocated && node.allocated !== null) lines.push(`${formatBytes(node.allocated)} em disco`);
  if (node.kind === "dir") lines.push(`${formatCount(node.fileCount)} arquivos`);
  if (node.modified !== null) lines.push(`Modificado em ${formatDate(node.modified)}`);
  return lines.join("\n");
}

interface Props {
  page: Children;
  /** Size of the folder on screen, for the proportion bars. */
  parentSize: number;
  /** Mention the size on disk in the hover text (only when the scan measured it). */
  showAllocated: boolean;
  selectedId: NodeId | null;
  /** Item under the mouse in the treemap: its row is highlighted. */
  highlightId: NodeId | null;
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
  highlightId,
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

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 justify-between border-b border-areia px-[18px] py-3.5 text-xs font-semibold text-argila-suave">
        <span>Nome</span>
        <span>Tamanho</span>
      </div>

      {items.length === 0 && others === null ? (
        <p className="p-6 text-center text-sm text-argila-suave">Pasta vazia.</p>
      ) : (
        <ul className="min-h-0 flex-1 overflow-auto" aria-label="Itens da pasta">
          {items.map((node) => {
            const selected = node.id === selectedId;
            const skipped = node.kind === "skipped";
            const SkipIcon = node.skipReason === null ? null : SKIP_LUCIDE[node.skipReason];
            const background = selected
              ? "bg-selo-fundo"
              : node.id === highlightId
                ? "bg-linha-hover"
                : "hover:bg-linha-hover";
            return (
              <li
                key={node.id}
                ref={selected ? selectedRef : undefined}
                aria-selected={selected}
                onClick={() => onSelect(node.id)}
                onDoubleClick={() => onEnter(node)}
                onContextMenu={(e) => {
                  onSelect(node.id);
                  onContextMenu(node, e);
                }}
                title={rowHint(node, showAllocated)}
                className={`cursor-default ${background}`}
              >
                <Row
                  name={node.name}
                  size={node.size}
                  whole={parentSize}
                  color={skipped ? MERGED_COLOR : CATEGORY_COLOR[node.category]}
                  muted={skipped}
                  trailing={
                    SkipIcon !== null ? (
                      <SkipIcon size={14} strokeWidth={2} aria-hidden className="shrink-0 text-argila-suave" />
                    ) : canEnter(node) ? (
                      <ChevronRight size={14} strokeWidth={2} aria-hidden className="shrink-0 text-argila-suave" />
                    ) : null
                  }
                />
              </li>
            );
          })}

          {others !== null && (
            <li onClick={onShowMore} title="Mostrar mais itens" className="cursor-pointer hover:bg-linha-hover">
              <Row
                name={`outros (${formatCount(others.count)} ${others.count === 1 ? "item" : "itens"})`}
                size={others.size}
                whole={parentSize}
                color={MERGED_COLOR}
                muted
              />
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

function Row({
  name,
  size,
  whole,
  color,
  muted = false,
  trailing = null,
}: {
  name: string;
  size: number;
  whole: number;
  color: string;
  muted?: boolean;
  trailing?: ReactNode;
}) {
  const pct = whole > 0 ? Math.min(100, (size / whole) * 100) : 0;
  return (
    <div className="flex flex-col gap-1.5 border-b border-areia/60 px-[18px] py-3">
      <div className="flex items-center justify-between gap-3">
        <span className={`flex min-w-0 items-center gap-2 font-semibold ${muted ? "text-argila-media" : ""}`}>
          <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: color }} />
          <span className="truncate">{name}</span>
          {trailing}
        </span>
        <span className="shrink-0 font-mono text-[13px]">{formatBytes(size)}</span>
      </div>
      <div className="flex items-center gap-2">
        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-areia">
          <span className="block h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
        </span>
        <span className="w-11 shrink-0 text-right font-mono text-[11px] text-argila-suave">
          {formatPercent(size, whole)}
        </span>
      </div>
    </div>
  );
}
