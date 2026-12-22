import { useEffect, useRef, useState } from "react";
import { useT } from "../../i18n";
import { formatClock, shortenPath } from "../../lib/format";

/** Longest path (in characters) that fits one line of a dialog. */
const PATH_CHARS = 58;

interface Props {
  title: string;
  /** What is happening, or how much is done. */
  text: string;
  /** From 0 to 1; `null` when it cannot be known (the bar then only moves). */
  fraction: number | null;
  /** The file or folder being worked on. */
  path?: string;
}

/** Progress of a removal, inside a dialog: title, bar and stopwatch. */
export function WorkProgress({ title, text, fraction, path }: Props) {
  const t = useT();
  const ref = useRef<HTMLDivElement | null>(null);
  const [elapsed, setElapsed] = useState(0);

  // Takes the focus from the button that started the work and is now gone.
  useEffect(() => {
    ref.current?.focus();
    const startedAt = Date.now();
    const timer = window.setInterval(() => setElapsed(Date.now() - startedAt), 250);
    return () => window.clearInterval(timer);
  }, []);

  const percent = fraction === null ? null : Math.floor(Math.min(1, Math.max(0, fraction)) * 100);

  return (
    <div ref={ref} tabIndex={-1} className="flex flex-col gap-2.5 outline-none">
      <div className="flex items-baseline justify-between gap-4">
        <span className="flex min-w-0 items-center gap-2 font-semibold">
          <span aria-hidden className="h-2 w-2 shrink-0 rounded-full bg-destaque motion-safe:animate-pulse" />
          <span role="status" className="truncate">
            {title}
          </span>
        </span>
        {percent !== null && <span className="shrink-0 font-mono text-lg text-destaque">{percent}%</span>}
      </div>
      <div
        role="progressbar"
        aria-label={title}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent ?? undefined}
        className="relative h-3 overflow-hidden rounded-full bg-areia"
      >
        {percent === null ? (
          <div className="indeterminate absolute inset-y-0 w-1/3 rounded-full bg-destaque" />
        ) : (
          <div
            className="h-full rounded-full bg-destaque transition-[width] duration-200"
            style={{ width: `${percent}%` }}
          />
        )}
      </div>
      <div className="flex items-baseline justify-between gap-4 text-sm text-argila-media">
        <span className="min-w-0">{text}</span>
        <span className="shrink-0 font-mono text-xs tabular-nums text-argila-suave" aria-label={t.scanning.elapsed}>
          {formatClock(elapsed)}
        </span>
      </div>
      {path !== undefined && (
        <span className="truncate font-mono text-xs text-argila-suave" title={path}>
          {shortenPath(path, PATH_CHARS)}
        </span>
      )}
    </div>
  );
}
