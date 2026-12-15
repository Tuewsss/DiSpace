import { useEffect, useState, type MouseEvent } from "react";
import { topFiles, type FileEntry, type NodeId, type NodeInfo } from "../lib/api";
import { formatBytes } from "../lib/format";
import { CategoryBar, nodeIcon, PercentCell } from "./FileList";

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

const GRID_PLAIN = "grid grid-cols-[minmax(0,1fr)_5.5rem_6.5rem] items-center gap-3 px-3";
const GRID_ALLOC =
  "grid grid-cols-[minmax(0,1fr)_5.5rem_6.5rem] @md:grid-cols-[minmax(0,1fr)_5.5rem_5.5rem_6.5rem] items-center gap-3 px-3";

/** The largest files anywhere inside the folder on screen. */
export function TopFilesList(props: Props) {
  const { folderId, folderPath, folderSize, showAllocated, version, selectedId } = props;
  const [files, setFiles] = useState<FileEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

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

  if (error !== null) return <p className="p-4 text-sm text-rose-300">{error}</p>;
  if (files === null) return <p className="p-4 text-sm text-slate-500">Procurando os maiores arquivos…</p>;
  if (files.length === 0) return <p className="p-6 text-center text-sm text-slate-500">Nenhum arquivo nesta pasta.</p>;

  const grid = showAllocated ? GRID_ALLOC : GRID_PLAIN;
  const alloc = showAllocated ? "hidden @md:block" : "hidden";
  return (
    <div className="@container flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className={`${grid} border-b border-slate-800 bg-slate-900 py-2 text-xs uppercase tracking-wider text-slate-500`}>
        <span>Arquivo</span>
        <span className="text-right">Tamanho</span>
        <span className={`${alloc} text-right`}>Em disco</span>
        <span>%</span>
      </div>
      <ul className="min-h-0 flex-1 overflow-auto text-sm">
        {files.map(({ node, folder }) => {
          const selected = node.id === selectedId;
          const where = relative(folder, folderPath);
          return (
            <li
              key={node.id}
              onClick={() => props.onSelect(node.id)}
              onDoubleClick={() => props.onOpen(node)}
              onContextMenu={(e) => {
                props.onSelect(node.id);
                props.onContextMenu(node, e);
              }}
              title={`${folder}\nDuplo clique abre a pasta do arquivo`}
              className={`${grid} cursor-default py-1 ${selected ? "bg-sky-500/20" : "hover:bg-slate-800/60"}`}
            >
              <span className="flex min-w-0 items-center gap-2">
                <CategoryBar node={node} />
                <span className="w-5 shrink-0 text-center">{nodeIcon(node)}</span>
                <span className="min-w-0">
                  <span className="block truncate">{node.name}</span>
                  <span className="block truncate text-xs text-slate-500">{where || "(nesta pasta)"}</span>
                </span>
              </span>
              <span className="text-right tabular-nums">{formatBytes(node.size)}</span>
              <span className={`${alloc} text-right tabular-nums text-slate-400`}>
                {node.allocated === null ? "" : formatBytes(node.allocated)}
              </span>
              <PercentCell size={node.size} whole={folderSize} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}
