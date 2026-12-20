import { useEffect, useState } from "react";
import { topExtensions, type ExtensionStats, type NodeId } from "../../lib/api";
import { CATEGORY_COLOR, CATEGORY_LABEL, MERGED_COLOR } from "../../lib/colors";
import { formatBytes, formatCount, sentence } from "../../lib/format";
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

function files(count: number): string {
  return `${formatCount(count)} ${count === 1 ? "arquivo" : "arquivos"}`;
}

/** Space per file extension inside the folder on screen. */
export function ExtensionsList({ folderId, folderSize, showAllocated, version }: Props) {
  const [stats, setStats] = useState<ExtensionStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const hover = useHoverCard();

  useEffect(() => {
    let alive = true;
    setError(null);
    topExtensions(folderId, LIMIT)
      .then((s) => alive && setStats(s))
      .catch((err: unknown) => alive && setError(String(err)));
    return () => {
      alive = false;
    };
  }, [folderId, version]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {hover.card}
      <ListHeader name="Tipo" />
      {error !== null ? (
        <ListMessage error>{sentence(`Não deu para somar por tipo: ${error}`)}</ListMessage>
      ) : stats === null ? (
        <ListMessage>Somando por tipo…</ListMessage>
      ) : stats.items.length === 0 ? (
        <ListMessage>Nenhum arquivo nesta pasta.</ListMessage>
      ) : (
        <ul className="min-h-0 flex-1 overflow-auto" aria-label="Espaço por tipo de arquivo">
          {stats.items.map((s) => (
            <li
              key={s.extension}
              {...(showAllocated && s.allocated !== null
                ? hover.bind({
                    title: s.extension === "" ? "(sem extensão)" : `.${s.extension}`,
                    lines: [`${formatBytes(s.allocated)} em disco`],
                  })
                : {})}
              className="hover:bg-linha-hover"
            >
              <ListRow
                name={s.extension === "" ? "(sem extensão)" : `.${s.extension}`}
                size={s.size}
                whole={folderSize}
                color={CATEGORY_COLOR[s.category]}
                subtitle={`${CATEGORY_LABEL[s.category]} · ${files(s.fileCount)}`}
              />
            </li>
          ))}
          {stats.others !== null && (
            <li>
              <ListRow
                name={`outros (${formatCount(stats.others.extensionCount)} tipos)`}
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
