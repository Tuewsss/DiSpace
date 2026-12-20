import { useEffect, useRef, type MouseEvent, type ReactNode } from "react";
import { ChevronRight, Link2, Lock, TriangleAlert, type LucideIcon } from "lucide-react";
import type { Children, NodeId, NodeInfo, SkipReason } from "../../lib/api";
import { CATEGORY_COLOR, CATEGORY_LABEL, MERGED_COLOR } from "../../lib/colors";
import { formatBytes, formatCount, formatDate, formatPercent } from "../../lib/format";
import { canEnter } from "../../store/scanStore";
import { useHoverCard, type HoverInfo } from "../common/HoverCard";
import { KnownIcon } from "../common/KnownIcon";
import { badgeHint, KnownTag } from "../common/KnownTag";

const SKIP_ICON: Record<SkipReason, LucideIcon> = {
  reparsePoint: Link2,
  accessDenied: Lock,
  error: TriangleAlert,
};

const SKIP_HINT: Record<SkipReason, string> = {
  reparsePoint: "Atalho de pasta (junction/link): não é seguido, para não contar nada duas vezes",
  accessDenied: "Sem permissão para listar esta pasta",
  error: "Erro ao ler esta pasta",
};

/** Color of an item in the lists, the same as its treemap block. */
export function itemColor(node: NodeInfo): string {
  return node.kind === "skipped" ? MERGED_COLOR : CATEGORY_COLOR[node.category];
}

/** "Nome / Tamanho" heading on top of the lists of the side panel. */
export function ListHeader({ name, size = "Tamanho" }: { name: string; size?: string }) {
  return (
    <div className="flex shrink-0 justify-between border-b border-areia px-[18px] py-3.5 text-xs font-semibold text-argila-suave">
      <span>{name}</span>
      <span>{size}</span>
    </div>
  );
}

/** Short message in place of a list (loading, empty, error). */
export function ListMessage({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return (
    <p role={error ? "alert" : undefined} className={`p-6 text-center text-sm ${error ? "text-selo-texto" : "text-argila-suave"}`}>
      {children}
    </p>
  );
}

/** Hover card of a row: what the row alone does not show. */
function rowHint(node: NodeInfo, showAllocated: boolean): HoverInfo {
  const lines: string[] = [];
  if (node.known !== null) lines.push(badgeHint(node.known));
  if (node.hardlink !== null) {
    lines.push(
      `Hardlink: outro nome de um arquivo de ${formatBytes(node.hardlink)} que já foi contado em outra pasta, por isso aqui conta 0 B`,
    );
  }
  if (node.skipReason !== null) lines.push(SKIP_HINT[node.skipReason]);
  else lines.push(node.kind === "dir" ? `Pasta · ${CATEGORY_LABEL[node.category]}` : CATEGORY_LABEL[node.category]);
  if (showAllocated && node.allocated !== null) lines.push(`${formatBytes(node.allocated)} em disco`);
  if (node.kind === "dir") lines.push(`${formatCount(node.fileCount)} arquivos`);
  if (node.modified !== null) lines.push(`Modificado em ${formatDate(node.modified)}`);
  return {
    title: node.known?.name ?? node.name,
    // The name on disk, when the row shows the recognized one.
    path: node.known !== null && node.known.name !== node.name ? node.name : null,
    lines,
  };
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
  const hover = useHoverCard();

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {hover.card}
      <ListHeader name="Nome" />

      {items.length === 0 && others === null ? (
        <ListMessage>Pasta vazia.</ListMessage>
      ) : (
        <ul className="min-h-0 flex-1 overflow-auto" aria-label="Itens da pasta">
          {items.map((node) => {
            const selected = node.id === selectedId;
            const SkipIcon = node.skipReason === null ? null : SKIP_ICON[node.skipReason];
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
                {...hover.bind(rowHint(node, showAllocated))}
                className={`cursor-default ${background}`}
              >
                <ListRow
                  name={node.known?.name ?? node.name}
                  size={node.size}
                  whole={parentSize}
                  color={itemColor(node)}
                  icon={node.known !== null ? <KnownIcon badge={node.known} color={itemColor(node)} /> : null}
                  muted={node.kind === "skipped"}
                  subtitle={
                    node.known !== null && node.known.name.toLowerCase() !== node.name.toLowerCase() ? (
                      <span className="font-mono">{node.name}</span>
                    ) : null
                  }
                  trailing={
                    <>
                      {node.known !== null && <KnownTag badge={node.known} />}
                      {node.hardlink !== null && (
                        <span className="shrink-0 rounded-md bg-areia px-1.5 py-px text-[11px] font-semibold text-argila-media">
                          Hardlink
                        </span>
                      )}
                      {SkipIcon !== null ? (
                        <SkipIcon size={14} strokeWidth={2} aria-hidden className="shrink-0 text-argila-suave" />
                      ) : canEnter(node) ? (
                        <ChevronRight size={14} strokeWidth={2} aria-hidden className="shrink-0 text-argila-suave" />
                      ) : null}
                    </>
                  }
                />
              </li>
            );
          })}

          {others !== null && (
            <li
              onClick={onShowMore}
              {...hover.bind({ title: "Mostrar mais itens" })}
              className="cursor-pointer hover:bg-linha-hover"
            >
              <ListRow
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

/**
 * One row of the side panel lists: color square (or `icon`), name, size in mono and a thin bar
 * with the share of `whole`. `subtitle` goes under the name (a file's folder, an extension's type).
 */
export function ListRow({
  name,
  size,
  whole,
  color,
  icon = null,
  muted = false,
  trailing = null,
  subtitle = null,
}: {
  name: string;
  size: number;
  whole: number;
  color: string;
  /** 16 px, in place of the color square (the icon of a recognized app). */
  icon?: ReactNode;
  muted?: boolean;
  trailing?: ReactNode;
  subtitle?: ReactNode;
}) {
  const pct = whole > 0 ? Math.min(100, (size / whole) * 100) : 0;
  return (
    <div className="flex flex-col gap-1.5 border-b border-areia/60 px-[18px] py-3">
      <div className="flex items-center justify-between gap-3">
        <span className={`flex min-w-0 items-center gap-2 font-semibold ${muted ? "text-argila-media" : ""}`}>
          {icon ?? <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: color }} />}
          <span className="truncate">{name}</span>
          {trailing}
        </span>
        <span className="shrink-0 font-mono text-[13px]">{formatBytes(size)}</span>
      </div>
      {subtitle !== null && (
        <div className={`-mt-1 truncate text-xs text-argila-suave ${icon === null ? "pl-[18px]" : "pl-6"}`}>
          {subtitle}
        </div>
      )}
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
