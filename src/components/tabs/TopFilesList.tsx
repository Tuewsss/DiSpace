import { type MouseEvent } from "react";
import { topFiles, type Category, type FileFilter, type NodeId, type NodeInfo } from "../../lib/api";
import { useT } from "../../i18n";
import { CATEGORIES } from "../../lib/colors";
import { formatBytes, formatCount, formatDate, sentence } from "../../lib/format";
import { useLoad } from "../../lib/useLoad";
import { useScanStore, type FilesFilter } from "../../store/scanStore";
import { itemColor, ListHeader, ListMessage, ListRow } from "./FileList";
import { useHoverCard } from "../common/HoverCard";

/** How many files the tab shows. */
const LIMIT = 200;

/** "Grandes e velhos": at least this big... */
const OLD_MIN_SIZE = 100 * 1024 * 1024;
/** ...and not written for this long. */
const OLD_AGE_SECONDS = 365 * 24 * 3600;

interface Props {
  folderId: NodeId;
  folderPath: string;
  folderSize: number;
  showAllocated: boolean;
  /** Bumped when the tree changes, to load again. */
  version: number;
  selectedId: NodeId | null;
  onSelect: (id: NodeId) => void;
  /** Double click: open the folder that holds the file, with the file selected. */
  onOpen: (file: NodeInfo) => void;
  onContextMenu: (node: NodeInfo, e: MouseEvent) => void;
}

/** Path of `folder` relative to the folder on screen ("" when it is that folder). */
function relative(folder: string, base: string): string {
  if (!folder.toLowerCase().startsWith(base.toLowerCase())) return folder;
  return folder.slice(base.length).replace(/^[\\/]+/, "");
}

/** What the backend filters by; "old" is counted from now. */
function toFilter({ old, category }: FilesFilter): FileFilter | null {
  if (!old && category === null) return null;
  return {
    minSize: old ? OLD_MIN_SIZE : 0,
    modifiedBefore: old ? Math.floor(Date.now() / 1000) - OLD_AGE_SECONDS : null,
    category,
    // A program's file is never "forgotten": removing it breaks the program.
    skipPrograms: old,
  };
}

/** The largest files anywhere inside the folder on screen; optionally only the big and old ones. */
export function TopFilesList(props: Props) {
  const { folderId, folderPath, folderSize, showAllocated, version, selectedId } = props;
  const filter = useScanStore((s) => s.filesFilter);
  const setFilter = useScanStore((s) => s.setFilesFilter);
  // A new filter clears the list, so the old one never reads as the filtered result.
  const { data: files, error } = useLoad(
    () => topFiles(folderId, LIMIT, toFilter(filter)),
    [folderId, version, filter],
    true,
  );
  const hover = useHoverCard();
  const t = useT();
  const m = t.topFiles;

  const total = files?.reduce((sum, entry) => sum + entry.node.size, 0) ?? 0;
  const categoryLabel = filter.category === null ? null : t.categories[filter.category];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {hover.card}
      <div className="flex shrink-0 flex-wrap items-center gap-1 border-b border-areia px-3.5 py-2.5">
        <div role="radiogroup" aria-label={m.show} className="flex gap-1">
          {[
            { old: false, label: m.all },
            { old: true, label: m.old },
          ].map((option) => (
            <button
              key={option.label}
              type="button"
              role="radio"
              aria-checked={filter.old === option.old}
              onClick={() => setFilter({ ...filter, old: option.old })}
              className={`btn rounded-[8px] px-2.5 py-1 text-xs ${
                filter.old === option.old
                  ? "bg-selo-fundo font-semibold text-selo-texto"
                  : "text-argila-media hover:bg-linha-hover"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
        <select
          aria-label={m.type}
          value={filter.category ?? ""}
          onChange={(e) => setFilter({ ...filter, category: e.target.value === "" ? null : (e.target.value as Category) })}
          className="select-tema ml-auto min-w-0 rounded-[8px] border border-areia-borda bg-papel-claro px-2 py-1 text-xs text-argila"
        >
          <option value="">{m.allTypes}</option>
          {CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {t.categories[category]}
            </option>
          ))}
        </select>
      </div>

      {filter.old && files !== null && files.length > 0 && error === null && (
        <div className="shrink-0 border-b border-areia px-[18px] py-2.5 text-xs text-argila-suave">
          <span className="font-semibold text-argila">
            {m.oldCount(files.length, formatCount(files.length), files.length === LIMIT)} · {formatBytes(total)}
          </span>
          <br />
          {m.oldText}
        </div>
      )}

      <ListHeader name={t.lists.file} />
      {error !== null ? (
        <ListMessage error>{sentence(m.failed(error))}</ListMessage>
      ) : files === null ? (
        <ListMessage>{m.loading}</ListMessage>
      ) : files.length === 0 ? (
        <ListMessage>
          {filter.old ? m.noneOld(categoryLabel) : categoryLabel !== null ? m.noneOfType(categoryLabel) : m.none}
        </ListMessage>
      ) : (
        <ul className="min-h-0 flex-1 overflow-auto" aria-label={m.list}>
          {files.map(({ node, folder }) => {
            const selected = node.id === selectedId;
            const changed = node.modified !== null ? t.lists.modified(formatDate(node.modified)) : null;
            const hint = {
              title: node.name,
              path: folder,
              lines: [
                t.categories[node.category],
                changed,
                showAllocated && node.allocated !== null ? t.lists.onDisk(formatBytes(node.allocated)) : null,
                t.lists.openFileFolder,
              ],
            };
            const where = relative(folder, folderPath) || m.here;
            return (
              <li
                key={node.id}
                aria-selected={selected}
                onClick={() => props.onSelect(node.id)}
                onDoubleClick={() => props.onOpen(node)}
                onContextMenu={(e) => {
                  props.onSelect(node.id);
                  props.onContextMenu(node, e);
                }}
                {...hover.bind(hint)}
                className={`cursor-default ${selected ? "bg-selo-fundo" : "hover:bg-linha-hover"}`}
              >
                <ListRow
                  name={node.name}
                  size={node.size}
                  whole={folderSize}
                  color={itemColor(node)}
                  subtitle={
                    filter.old && node.modified !== null ? (
                      <>
                        <span>{formatDate(node.modified)}</span> · <span className="font-mono">{where}</span>
                      </>
                    ) : (
                      <span className="font-mono">{where}</span>
                    )
                  }
                />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
