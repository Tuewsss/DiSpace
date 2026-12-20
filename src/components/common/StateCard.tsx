import type { ReactNode } from "react";
import { FolderOpen, HardDrive, TriangleAlert } from "lucide-react";
import { sentence } from "../../lib/format";

const ICONS = { alert: TriangleAlert, drive: HardDrive, folder: FolderOpen } as const;

/** Empty, error and "no access" states share one look: card, icon in a soft square, short text. */
export function StateCard({
  title,
  detail,
  action,
  icon = "alert",
}: {
  title: string;
  /** Shown as a sentence (capital letter, final period), so raw error texts can go here. */
  detail: string | null;
  action?: ReactNode;
  icon?: keyof typeof ICONS;
}) {
  const Icon = ICONS[icon];
  return (
    <div className="flex w-full max-w-[560px] items-start gap-4 rounded-[20px] border border-areia-borda bg-papel-claro p-5">
      <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-selo-fundo text-selo-texto">
        <Icon size={22} strokeWidth={2} aria-hidden />
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{title}</p>
        {detail !== null && <p className="mt-0.5 break-words text-sm text-argila-media">{sentence(detail)}</p>}
        {action !== undefined && <div className="mt-3">{action}</div>}
      </div>
    </div>
  );
}
