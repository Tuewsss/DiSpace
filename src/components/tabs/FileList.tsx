import { useEffect, useRef, type MouseEvent, type ReactNode } from "react";
import { ChevronRight, Link2, Lock, TriangleAlert, type LucideIcon } from "lucide-react";
import type { Children, NodeId, NodeInfo, SkipReason } from "../../lib/api";
import { useT, type Messages } from "../../i18n";
import { CATEGORY_COLOR, MERGED_COLOR } from "../../lib/colors";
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

/** Color of an item in the lists, the same as its treemap block. */
export function itemColor(node: NodeInfo): string {
  return node.kind === "skipped" ? MERGED_COLOR : CATEGORY_COLOR[node.category];
}

/** "Nome / Tamanho" heading on top of the lists of the side panel. */
export function ListHeader({ name, size }: { name: string; size?: string }) {
  const t = useT();
  return (
    <div className="flex shrink-0 justify-between border-b border-areia px-[18px] py-3.5 text-xs font-semibold text-argila-suave">
      <span>{name}</span>
      <span>{size ?? t.lists.size}</span>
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
function rowHint(t: Messages, node: NodeInfo, showAllocated: boolean): HoverInfo {
  const m = t.lists;
  const lines: string[] = [];
  if (node.known !== null) lines.push(badgeHint(t, node.known));
  if (node.hardlink !== null) lines.push(m.hardlinkHint(formatBytes(node.hardlink)));
  const category = t.categories[node.category];
  if (node.skipReason !== null) lines.push(m.skip[node.skipReason]);
  else lines.push(node.kind === "dir" ? m.folder(category) : category);
  if (showAllocated && node.allocated !== null) lines.push(m.onDisk(formatBytes(node.allocated)));
  if (node.kind === "dir") lines.push(m.files(formatCount(node.fileCount)));
  if (node.modified !== null) lines.push(m.modified(formatDate(node.modified)));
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
  const t = useT();

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {hover.card}
      <ListHeader name={t.lists.name} />

      {items.length === 0 && others === null ? (
        <ListMessage>{t.lists.emptyFolder}</ListMessage>
      ) : (
        <ul className="min-h-0 flex-1 overflow-auto" aria-label={t.lists.folderItems}>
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
                {...hover.bind(rowHint(t, node, showAllocated))}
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
                          {t.lists.hardlink}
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
              {...hover.bind({ title: t.lists.showMore })}
              className="cursor-pointer hover:bg-linha-hover"
            >
              <ListRow
                name={t.treemap.others(others.count, formatCount(others.count))}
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
