import { type MouseEvent } from "react";
import { useT, type Messages } from "../../i18n";
import { getKnownItems, type KnownEntry, type KnownKind } from "../../lib/api";
import { CATEGORY_COLOR } from "../../lib/colors";
import { formatDate, sentence, withoutUserFolder } from "../../lib/format";
import { useLoad } from "../../lib/useLoad";
import { useScanStore, type KnownFilter as Filter } from "../../store/scanStore";
import { ListHeader, ListMessage, ListRow } from "./FileList";
import { useHoverCard } from "../common/HoverCard";
import { KnownIcon } from "../common/KnownIcon";
import { KnownTag, badgeHint } from "../common/KnownTag";

const FILTERS: Filter[] = ["all", "game", "app", "system", "cache"];

/** Launchers (Steam...) are listed with the apps. */
function matches(filter: Filter, kind: KnownKind): boolean {
  if (filter === "all") return true;
  if (filter === "app") return kind === "app" || kind === "launcher";
  return kind === filter;
}

/** Color of the square and bar: the treemap category closest to each kind. */
const KIND_COLOR: Record<KnownKind, string> = {
  game: CATEGORY_COLOR.appData,
  app: CATEGORY_COLOR.appData,
  launcher: CATEGORY_COLOR.appData,
  system: CATEGORY_COLOR.system,
  cache: CATEGORY_COLOR.archive,
};

/**
 * "Jogo da Steam · jogado em 12/03/2026", "Programa instalado · Discord Inc."; for caches and
 * parts of Windows the tag already says the kind, so the line shows where it is.
 */
function subtitle(t: Messages, entry: KnownEntry): string {
  if (entry.kind === "cache" || entry.kind === "system") return withoutUserFolder(entry.path);
  const parts = [badgeHint(t, entry)];
  if (entry.publisher !== null) parts.push(entry.publisher);
  if (entry.lastUsed !== null) parts.push(t.knownList.played(formatDate(entry.lastUsed)));
  return parts.join(" · ");
}

interface Props {
  /** Size of the whole scan, for the proportion bars. */
  total: number;
  /** Bumped when the tree changes, to load again. */
  version: number;
  /** Double click: show the item in the folder view. */
  onOpen: (entry: KnownEntry) => void;
  /** Right click: the item menu (uninstall, trash...). */
  onContextMenu: (entry: KnownEntry, e: MouseEvent) => void;
}

/** Everything DiSpace recognized in the scan (not only in the folder on screen). */
export function KnownList({ total, version, onOpen, onContextMenu }: Props) {
  const { data: items, error } = useLoad(() => getKnownItems(), [version]);
  // In the store, so the "Resumo" cards can open the tab already filtered.
  const filter = useScanStore((s) => s.knownFilter);
  const setFilter = useScanStore((s) => s.setKnownFilter);
  const hover = useHoverCard();
  const t = useT();
  const m = t.knownList;

  const shown = items?.filter((entry) => matches(filter, entry.kind)) ?? [];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {hover.card}
      <div role="radiogroup" aria-label={m.show} className="flex shrink-0 flex-wrap gap-1 border-b border-areia px-3.5 py-2.5">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            role="radio"
            aria-checked={filter === f}
            onClick={() => setFilter(f)}
            className={`btn rounded-[8px] px-2.5 py-1 text-xs ${
              filter === f ? "bg-selo-fundo font-semibold text-selo-texto" : "text-argila-media hover:bg-linha-hover"
            }`}
          >
            {m.filters[f]}
          </button>
        ))}
      </div>
      <ListHeader name={m.wholeScan} />
      {error !== null ? (
        <ListMessage error>{sentence(m.failed(error))}</ListMessage>
      ) : items === null ? (
        <ListMessage>{m.loading}</ListMessage>
      ) : shown.length === 0 ? (
        <ListMessage>{filter === "all" ? m.noneAll : m.noneOfKind}</ListMessage>
      ) : (
        <ul className="min-h-0 flex-1 overflow-auto" aria-label={m.list}>
          {shown.map((entry) => {
            const hint = {
              title: entry.name,
              path: entry.path,
              lines: [
                `${t.known.kind[entry.kind]} · ${t.known.safety[entry.safety]}`,
                entry.note,
                entry.uninstall !== null ? m.hintUninstall : m.hint,
              ],
            };
            return (
              <li
                key={entry.nodeId}
                onDoubleClick={() => onOpen(entry)}
                onContextMenu={(e) => onContextMenu(entry, e)}
                {...hover.bind(hint)}
                className="cursor-default hover:bg-linha-hover"
              >
                <ListRow
                  name={entry.name}
                  size={entry.size}
                  whole={total}
                  color={KIND_COLOR[entry.kind]}
                  icon={<KnownIcon badge={entry} color={KIND_COLOR[entry.kind]} />}
                  subtitle={
                    entry.kind === "cache" || entry.kind === "system" ? (
                      <span className="font-mono">{subtitle(t, entry)}</span>
                    ) : (
                      subtitle(t, entry)
                    )
                  }
                  trailing={<KnownTag badge={entry} />}
                />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
