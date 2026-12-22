import { useT } from "../../i18n";
import { topExtensions, type NodeId } from "../../lib/api";
import { CATEGORY_COLOR, MERGED_COLOR } from "../../lib/colors";
import { formatBytes, formatCount, sentence } from "../../lib/format";
import { useLoad } from "../../lib/useLoad";
import { ListHeader, ListMessage, ListRow } from "./FileList";
import { useHoverCard } from "../common/HoverCard";

/** How many extensions the tab shows; the rest are added together. */
const LIMIT = 100;

interface Props {
  folderId: NodeId;
  folderSize: number;
  showAllocated: boolean;
  /** Bumped when the tree changes, to load again. */
  version: number;
}

/** Space per file extension inside the folder on screen. */
export function ExtensionsList({ folderId, folderSize, showAllocated, version }: Props) {
  const { data: stats, error } = useLoad(() => topExtensions(folderId, LIMIT), [folderId, version]);
  const hover = useHoverCard();
  const t = useT();
  const m = t.extensions;
  const files = (count: number) => m.files(count, formatCount(count));

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {hover.card}
      <ListHeader name={m.type} />
      {error !== null ? (
        <ListMessage error>{sentence(m.failed(error))}</ListMessage>
      ) : stats === null ? (
        <ListMessage>{m.loading}</ListMessage>
      ) : stats.items.length === 0 ? (
        <ListMessage>{t.topFiles.none}</ListMessage>
      ) : (
        <ul className="min-h-0 flex-1 overflow-auto" aria-label={m.list}>
          {stats.items.map((s) => (
            <li
              key={s.extension}
              {...(showAllocated && s.allocated !== null
                ? hover.bind({
                    title: s.extension === "" ? m.noExtension : `.${s.extension}`,
                    lines: [t.lists.onDisk(formatBytes(s.allocated))],
                  })
                : {})}
              className="hover:bg-linha-hover"
            >
              <ListRow
                name={s.extension === "" ? m.noExtension : `.${s.extension}`}
                size={s.size}
                whole={folderSize}
                color={CATEGORY_COLOR[s.category]}
                subtitle={`${t.categories[s.category]} · ${files(s.fileCount)}`}
              />
            </li>
          ))}
          {stats.others !== null && (
            <li>
              <ListRow
                name={m.others(formatCount(stats.others.extensionCount))}
                size={stats.others.size}
                whole={folderSize}
                color={MERGED_COLOR}
                muted
                subtitle={files(stats.others.fileCount)}
              />
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
