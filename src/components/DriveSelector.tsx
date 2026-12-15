import type { DriveInfo, DriveKind } from "../lib/api";
import { formatBytes } from "../lib/format";

const KIND_LABEL: Record<DriveKind, string> = {
  fixed: "Disco local",
  removable: "Removível",
  network: "Rede",
  optical: "Óptico",
  ramDisk: "RAM disk",
  unknown: "Desconhecido",
};

interface Props {
  drives: DriveInfo[];
  selected: string | null;
  onSelect: (path: string) => void;
}

export function DriveSelector({ drives, selected, onSelect }: Props) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {drives.map((d) => {
        const used = d.totalBytes - d.freeBytes;
        const pct = d.totalBytes > 0 ? (used / d.totalBytes) * 100 : 0;
        const isSelected = d.path === selected;
        const letter = d.path.replace(/\\$/, "");
        return (
          <li key={d.path}>
            <button
              type="button"
              onClick={() => onSelect(d.path)}
              className={`w-full rounded-lg border p-4 text-left transition-colors ${
                isSelected
                  ? "border-sky-500 bg-sky-500/10"
                  : "border-slate-800 bg-slate-900/60 hover:border-slate-600"
              }`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate font-medium">
                  {d.label || KIND_LABEL[d.kind]}{" "}
                  <span className="text-slate-400">({letter})</span>
                </span>
                <span className="shrink-0 text-xs text-slate-500">
                  {d.fileSystem} · {KIND_LABEL[d.kind]}
                </span>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded bg-slate-800">
                <div
                  className={`h-full ${pct > 90 ? "bg-rose-500" : "bg-sky-500"}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="mt-2 text-xs text-slate-400">
                {formatBytes(d.freeBytes)} livres de {formatBytes(d.totalBytes)}
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
