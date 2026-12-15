import { Logo } from "./Logo";

interface Block {
  name: string;
  size?: string;
  /** Position and size in % of the map. */
  left: number;
  top: number;
  width: number;
  height: number;
  color: string;
}

// Illustrative numbers, not a measurement: the design's sample of a C: drive.
const BLOCKS: Block[] = [
  { name: "Users", size: "182 GB", left: 0, top: 0, width: 48, height: 62, color: "bg-cat-video" },
  { name: "Games", size: "120 GB", left: 0, top: 62, width: 48, height: 38, color: "bg-cat-app-data" },
  { name: "Windows", size: "34 GB", left: 48, top: 0, width: 30, height: 45, color: "bg-cat-system" },
  { name: "Program Files", size: "28 GB", left: 78, top: 0, width: 22, height: 45, color: "bg-cat-document" },
  { name: "Downloads", size: "22 GB", left: 48, top: 45, width: 22, height: 55, color: "bg-cat-archive" },
  { name: "hiberfil", left: 70, top: 45, width: 15, height: 30, color: "bg-cat-app-data-claro" },
  { name: "outros", left: 85, top: 45, width: 15, height: 30, color: "bg-cat-other" },
  { name: "pagefile.sys", left: 70, top: 75, width: 30, height: 25, color: "bg-cat-image" },
];

/** The result screen redrawn in HTML: the treemap the app shows after a scan. */
export function AppMockup() {
  return (
    <div
      role="img"
      aria-label="Prévia do DiSpace: o disco C: dividido em blocos proporcionais ao espaço, com Users, Games e Windows entre os maiores"
      className="min-w-0 flex-[1_1_520px] rounded-[22px] border border-areia-borda bg-papel-claro p-3 shadow-flutuante sm:p-4"
    >
      <div aria-hidden="true">
        <div className="flex items-center justify-between gap-3 px-1.5 pt-1 pb-3.5">
          <div className="flex items-center gap-2">
            <Logo width={22} />
            <span className="font-display text-[15px] font-bold">DiSpace</span>
            <span className="rounded-lg bg-pilula px-2.5 py-1 font-mono text-xs">C: 476 GB</span>
          </div>
          <span className="rounded-lg bg-selo-fundo px-2.5 py-1 font-mono text-xs text-selo-texto">Concluído</span>
        </div>
        <div className="px-1.5 pb-2.5 text-[13px] text-argila-suave">
          C:\ › <b className="text-argila">Visão geral</b>
        </div>
        <div className="relative h-[260px] overflow-hidden rounded-[14px] text-[13px] leading-[1.3] font-semibold sm:h-[330px]">
          {BLOCKS.map((b) => (
            <div
              key={b.name}
              className={`absolute overflow-hidden rounded-xl border-[3px] border-papel-claro p-2.5 break-words sm:p-3 ${b.color}`}
              style={{ left: `${b.left}%`, top: `${b.top}%`, width: `${b.width}%`, height: `${b.height}%` }}
            >
              {b.name}
              {b.size && (
                <>
                  <br />
                  <span className="font-mono font-medium">{b.size}</span>
                </>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
