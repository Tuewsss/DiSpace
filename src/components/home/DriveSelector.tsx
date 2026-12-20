import { Disc, HardDrive, MemoryStick, Network, Usb } from "lucide-react";
import type { DriveInfo, DriveKind } from "../../lib/api";
import { formatBytesShort } from "../../lib/format";

const KIND_LABEL: Record<DriveKind, string> = {
  fixed: "Disco local",
  removable: "Removível",
  network: "Rede",
  optical: "Óptico",
  ramDisk: "Disco de RAM",
  unknown: "Disco",
};

const KIND_ICON: Record<DriveKind, typeof HardDrive> = {
  fixed: HardDrive,
  removable: Usb,
  network: Network,
  optical: Disc,
  ramDisk: MemoryStick,
  unknown: HardDrive,
};

/** "C:" from "C:\". */
export function driveLetter(path: string): string {
  return path.replace(/\\$/, "");
}

/** "C:" for a drive root, the folder name for a folder. */
export function scanLabel(path: string): string {
  if (/^[A-Za-z]:[\\/]?$/.test(path)) return driveLetter(path);
  return path.split(/[\\/]/).filter(Boolean).pop() ?? path;
}

/** "SSD · NTFS", "Removível · FAT32"... */
function driveDetail(d: DriveInfo): string {
  const media = d.media === "ssd" ? "SSD" : d.media === "hdd" ? "HD" : d.kind === "fixed" ? null : KIND_LABEL[d.kind];
  return [media, d.fileSystem].filter((s) => s !== null && s !== "").join(" · ");
}

interface Props {
  drives: DriveInfo[];
  selected: string | null;
  onSelect: (path: string) => void;
  /** Double click on a card: scan it right away. */
  onScan: (path: string) => void;
}

export function DriveSelector({ drives, selected, onSelect, onScan }: Props) {
  return (
    <ul className="flex w-full max-w-[760px] flex-wrap justify-center gap-5" aria-label="Discos">
      {drives.map((d) => {
        const used = d.totalBytes - d.freeBytes;
        const pct = d.totalBytes > 0 ? (used / d.totalBytes) * 100 : 0;
        const isSelected = d.path === selected;
        const Icon = KIND_ICON[d.kind];
        return (
          <li key={d.path} className="w-[370px]">
            <button
              type="button"
              aria-pressed={isSelected}
              data-drive={d.path}
              onClick={() => onSelect(d.path)}
              onDoubleClick={() => onScan(d.path)}
              className={`flex w-full flex-col gap-4 rounded-[20px] border-2 bg-papel-claro p-6 text-left transition-[border-color,box-shadow] duration-150 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-destaque ${
                isSelected ? "border-destaque shadow-flutuante" : "border-areia-borda hover:border-borda-botao"
              }`}
            >
              <div className="flex w-full items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${
                      d.isSystem ? "bg-selo-fundo text-selo-texto" : "bg-ocre-fundo text-ocre-texto"
                    }`}
                  >
                    <Icon size={22} strokeWidth={2} aria-hidden />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate font-display text-xl font-bold tracking-[-0.01em]">
                      {d.label || KIND_LABEL[d.kind]} ({driveLetter(d.path)})
                    </div>
                    <div className="text-[13px] text-argila-suave">{driveDetail(d)}</div>
                  </div>
                </div>
                {d.isSystem && (
                  <span className="shrink-0 rounded-full bg-selo-fundo px-2.5 py-1 text-xs font-semibold text-selo-texto">
                    Sistema
                  </span>
                )}
              </div>
              <div
                className="h-2.5 w-full overflow-hidden rounded-full bg-areia"
                role="progressbar"
                aria-label="Espaço usado"
                aria-valuenow={Math.round(pct)}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className={`h-full rounded-full ${d.isSystem ? "bg-destaque" : "bg-ocre"}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="flex w-full justify-between gap-2 whitespace-nowrap font-mono text-[13px] text-argila-media">
                <span>{formatBytesShort(used)} usados</span>
                <span>
                  {formatBytesShort(d.freeBytes)} livres de {formatBytesShort(d.totalBytes)}
                </span>
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
