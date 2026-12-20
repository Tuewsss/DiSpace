import { useEffect, useState, type MouseEvent } from "react";
import { getKnownItems, type KnownEntry, type KnownKind } from "../../lib/api";
import { CATEGORY_COLOR } from "../../lib/colors";
import { formatDate, sentence } from "../../lib/format";
import { useScanStore, type KnownFilter as Filter } from "../../store/scanStore";
import { ListHeader, ListMessage, ListRow } from "./FileList";
import { useHoverCard } from "../common/HoverCard";
import { KnownIcon } from "../common/KnownIcon";
import { KIND_LABEL, KnownTag, SAFETY_LABEL, badgeHint } from "../common/KnownTag";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "Tudo" },
  { id: "game", label: "Jogos" },
  { id: "app", label: "Apps" },
  { id: "system", label: "Sistema" },
  { id: "cache", label: "Caches" },
];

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

/** A path without the user folder ("C:\Users\ana\"), which every user path repeats. */
function shortPath(path: string): string {
  return path.replace(/^[a-z]:\\users\\[^\\]+\\/i, "");
}

/**
 * "Jogo da Steam · jogado em 12/03/2026", "Programa instalado · Discord Inc."; for caches and
 * parts of Windows the tag already says the kind, so the line shows where it is.
 */
function subtitle(entry: KnownEntry): string {
  if (entry.kind === "cache" || entry.kind === "system") return shortPath(entry.path);
  const parts = [badgeHint(entry)];
  if (entry.publisher !== null) parts.push(entry.publisher);
  if (entry.lastUsed !== null) parts.push(`jogado em ${formatDate(entry.lastUsed)}`);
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
  const [items, setItems] = useState<KnownEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  // In the store, so the "Resumo" cards can open the tab already filtered.
  const filter = useScanStore((s) => s.knownFilter);
  const setFilter = useScanStore((s) => s.setKnownFilter);
  const hover = useHoverCard();

  useEffect(() => {
    let alive = true;
    setError(null);
    getKnownItems()
      .then((list) => alive && setItems(list))
      .catch((err: unknown) => alive && setError(String(err)));
    return () => {
      alive = false;
    };
  }, [version]);

  const shown = items?.filter((entry) => matches(filter, entry.kind)) ?? [];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {hover.card}
      <div role="radiogroup" aria-label="Mostrar" className="flex shrink-0 flex-wrap gap-1 border-b border-areia px-3.5 py-2.5">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            role="radio"
            aria-checked={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={`btn rounded-[8px] px-2.5 py-1 text-xs ${
              filter === f.id ? "bg-selo-fundo font-semibold text-selo-texto" : "text-argila-media hover:bg-linha-hover"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>
      <ListHeader name="Em toda a análise" />
      {error !== null ? (
        <ListMessage error>{sentence(`Não deu para listar os itens reconhecidos: ${error}`)}</ListMessage>
      ) : items === null ? (
        <ListMessage>Procurando jogos e apps…</ListMessage>
      ) : shown.length === 0 ? (
        <ListMessage>
          {filter === "all" ? "Nada reconhecido nesta análise." : "Nada deste tipo nesta análise."}
        </ListMessage>
      ) : (
        <ul className="min-h-0 flex-1 overflow-auto" aria-label="Jogos e apps">
          {shown.map((entry) => {
            const hint = {
              title: entry.name,
              path: entry.path,
              lines: [
                `${KIND_LABEL[entry.kind]} · ${SAFETY_LABEL[entry.safety]}`,
                entry.note,
                entry.uninstall !== null
                  ? "Duplo clique mostra na visão de pastas · botão direito desinstala"
                  : "Duplo clique mostra na visão de pastas",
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
                      <span className="font-mono">{subtitle(entry)}</span>
                    ) : (
                      subtitle(entry)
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
