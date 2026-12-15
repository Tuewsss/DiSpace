import { useEffect, useState } from "react";
import { topExtensions, type ExtensionStats, type NodeId } from "../lib/api";
import { CATEGORY_COLOR, CATEGORY_LABEL, MERGED_COLOR } from "../lib/colors";
import { formatBytes, formatCount } from "../lib/format";
import { PercentCell } from "./FileList";

/** How many extensions the tab shows; the rest are added together. */
const LIMIT = 100;

interface Props {
  folderId: NodeId;
  folderSize: number;
  showAllocated: boolean;
  /** Bumped when the tree changes, to load again. */
  version: number;
}

const GRID_PLAIN =
  "grid grid-cols-[minmax(0,1fr)_5.5rem_6.5rem] @md:grid-cols-[minmax(0,1fr)_5.5rem_6.5rem_5rem] items-center gap-3 px-3";
const GRID_ALLOC =
  "grid grid-cols-[minmax(0,1fr)_5.5rem_6.5rem] @md:grid-cols-[minmax(0,1fr)_5.5rem_5.5rem_6.5rem] @xl:grid-cols-[minmax(0,1fr)_5.5rem_5.5rem_6.5rem_5rem] items-center gap-3 px-3";

/** Space per file extension inside the folder on screen. */
export function ExtensionsList({ folderId, folderSize, showAllocated, version }: Props) {
  const [stats, setStats] = useState<ExtensionStats | null>(null);
  const [error, setError] = useState<string | null>(null);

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

  if (error !== null) return <p className="p-4 text-sm text-rose-300">{error}</p>;
  if (stats === null) return <p className="p-4 text-sm text-slate-500">Somando por tipo…</p>;
  if (stats.items.length === 0) return <p className="p-6 text-center text-sm text-slate-500">Nenhum arquivo nesta pasta.</p>;

  const grid = showAllocated ? GRID_ALLOC : GRID_PLAIN;
  const alloc = showAllocated ? "hidden @md:block" : "hidden";
  const files = showAllocated ? "hidden @xl:block" : "hidden @md:block";
  return (
    <div className="@container flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className={`${grid} border-b border-slate-800 bg-slate-900 py-2 text-xs uppercase tracking-wider text-slate-500`}>
        <span>Tipo</span>
        <span className="text-right">Tamanho</span>
        <span className={`${alloc} text-right`}>Em disco</span>
        <span>%</span>
        <span className={`${files} text-right`}>Arquivos</span>
      </div>
      <ul className="min-h-0 flex-1 overflow-auto text-sm">
        {stats.items.map((s) => (
          <li key={s.extension} className={`${grid} py-1.5 hover:bg-slate-800/60`}>
            <span className="flex min-w-0 items-center gap-2">
              <span className="h-3 w-1 shrink-0 rounded-sm" style={{ background: CATEGORY_COLOR[s.category] }} />
              <span className="truncate">{s.extension === "" ? "(sem extensão)" : `.${s.extension}`}</span>
              <span className="truncate text-xs text-slate-500">{CATEGORY_LABEL[s.category]}</span>
            </span>
            <span className="text-right tabular-nums">{formatBytes(s.size)}</span>
            <span className={`${alloc} text-right tabular-nums text-slate-400`}>
              {s.allocated === null ? "" : formatBytes(s.allocated)}
            </span>
            <PercentCell size={s.size} whole={folderSize} />
            <span className={`${files} text-right tabular-nums text-slate-400`}>{formatCount(s.fileCount)}</span>
          </li>
        ))}
        {stats.others !== null && (
          <li className={`${grid} py-1.5 text-slate-400`}>
            <span className="flex min-w-0 items-center gap-2">
              <span className="h-3 w-1 shrink-0 rounded-sm" style={{ background: MERGED_COLOR }} />
              <span className="truncate italic">outros ({formatCount(stats.others.extensionCount)} tipos)</span>
            </span>
            <span className="text-right tabular-nums">{formatBytes(stats.others.size)}</span>
            <span className={alloc} />
            <PercentCell size={stats.others.size} whole={folderSize} />
            <span className={`${files} text-right tabular-nums`}>{formatCount(stats.others.fileCount)}</span>
          </li>
        )}
      </ul>
    </div>
  );
}
