import { useEffect, useState, type MouseEvent } from "react";
import { topFiles, type FileEntry, type NodeId, type NodeInfo } from "../lib/api";
import { CATEGORY_LABEL } from "../lib/colors";
import { formatBytes, sentence } from "../lib/format";
import { itemColor, ListHeader, ListMessage, ListRow } from "./FileList";
import { useHoverCard } from "./HoverCard";

/** How many files the tab shows. */
const LIMIT = 200;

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

/** The largest files anywhere inside the folder on screen. */
export function TopFilesList(props: Props) {
  const { folderId, folderPath, folderSize, showAllocated, version, selectedId } = props;
  const [files, setFiles] = useState<FileEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const hover = useHoverCard();

  useEffect(() => {
    let alive = true;
    setError(null);
    topFiles(folderId, LIMIT)
      .then((list) => alive && setFiles(list))
      .catch((err: unknown) => alive && setError(String(err)));
    return () => {
      alive = false;
    };
  }, [folderId, version]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {hover.card}
      <ListHeader name="Arquivo" />
      {error !== null ? (
        <ListMessage error>{sentence(`Não deu para listar os arquivos: ${error}`)}</ListMessage>
      ) : files === null ? (
        <ListMessage>Procurando os maiores arquivos…</ListMessage>
      ) : files.length === 0 ? (
        <ListMessage>Nenhum arquivo nesta pasta.</ListMessage>
      ) : (
        <ul className="min-h-0 flex-1 overflow-auto" aria-label="Maiores arquivos">
          {files.map(({ node, folder }) => {
            const selected = node.id === selectedId;
            const hint = {
              title: node.name,
              path: folder,
              lines: [
                CATEGORY_LABEL[node.category],
                showAllocated && node.allocated !== null ? `${formatBytes(node.allocated)} em disco` : null,
                "Duplo clique abre a pasta do arquivo",
              ],
            };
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
                  subtitle={<span className="font-mono">{relative(folder, folderPath) || "nesta pasta"}</span>}
                />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
