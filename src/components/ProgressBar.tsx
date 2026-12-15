import { useEffect, useState } from "react";
import type { ScanEvent } from "../lib/api";
import { formatBytes, formatCount, formatDuration } from "../lib/format";
import type { ScanningEvent } from "../store/scanStore";

interface Props {
  path: string;
  running: boolean;
  startedAt: number | null;
  event: ScanEvent | null;
  lastScanning: ScanningEvent | null;
}

/** Live elapsed time while `running`; frozen otherwise. */
function useElapsed(startedAt: number | null, running: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(timer);
  }, [running]);
  return startedAt === null ? 0 : Math.max(0, now - startedAt);
}

export function ProgressBar({ path, running, startedAt, event, lastScanning }: Props) {
  const elapsed = useElapsed(startedAt, running);

  let title: string;
  let detail: string | null = null;
  let percent: number | null = null; // null = indeterminate bar
  let barClass = "bg-sky-500";

  switch (event?.phase) {
    case undefined:
      title = `Iniciando varredura de ${path}…`;
      break;
    case "scanning":
      title = `Escaneando ${path}`;
      if (event.bytesTotal !== null && event.bytesTotal > 0) {
        // Never 100% while scanning: the finalize phase still has to run.
        percent = Math.min(99, (event.bytesSeen / event.bytesTotal) * 100);
      }
      detail = event.currentPath;
      break;
    case "finalizing":
      title = "Finalizando";
      percent = event.total > 0 ? (event.done / event.total) * 100 : 100;
      detail = `Organizando ${formatCount(event.done)} / ${formatCount(event.total)} pastas`;
      barClass = "bg-violet-500";
      break;
    case "done":
      title = `Concluído em ${formatDuration(event.elapsedMs)} — ${formatBytes(event.totalBytes)} em ${path}`;
      percent = 100;
      barClass = "bg-emerald-500";
      break;
    case "cancelled":
      title = "Varredura cancelada";
      percent = 0;
      break;
    case "error":
      title = "Erro na varredura";
      detail = event.message;
      percent = 0;
      barClass = "bg-rose-500";
      break;
  }

  // Final numbers come from `done`; otherwise from the latest `scanning` event.
  const counters =
    event?.phase === "done"
      ? { files: event.files, dirs: event.dirs, skipped: event.skipped, bytes: event.totalBytes }
      : lastScanning !== null
        ? {
            files: lastScanning.files,
            dirs: lastScanning.dirs,
            skipped: lastScanning.skipped,
            bytes: lastScanning.bytesSeen,
          }
        : null;

  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/60 p-4">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="truncate font-medium">{title}</h2>
        <span className="shrink-0 text-sm tabular-nums text-slate-400">
          {percent !== null && running ? `${Math.floor(percent)}% · ` : ""}⏱{" "}
          {formatDuration(event?.phase === "done" ? event.elapsedMs : elapsed)}
        </span>
      </div>

      <div className="relative mt-3 h-2 overflow-hidden rounded bg-slate-800">
        {percent === null ? (
          <div className="indeterminate absolute inset-y-0 w-1/3 rounded bg-sky-500" />
        ) : (
          <div
            className={`h-full transition-[width] duration-100 ${barClass}`}
            style={{ width: `${percent}%` }}
          />
        )}
      </div>

      {detail !== null && (
        <p
          className={`mt-2 truncate text-xs ${event?.phase === "error" ? "text-rose-300" : "text-slate-500"}`}
          title={detail}
        >
          {detail}
        </p>
      )}

      {counters !== null && (
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <Counter label="Arquivos" value={formatCount(counters.files)} />
          <Counter label="Pastas" value={formatCount(counters.dirs)} />
          <Counter label="Lidos" value={formatBytes(counters.bytes)} />
          <Counter
            label="Ignorados"
            value={formatCount(counters.skipped)}
            hint="Pastas sem acesso, atalhos de pasta (junctions/links) e erros de leitura"
          />
        </dl>
      )}
    </section>
  );
}

function Counter({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div title={hint}>
      <dt className="text-xs uppercase tracking-wider text-slate-500">{label}</dt>
      <dd className="tabular-nums text-slate-200">{value}</dd>
    </div>
  );
}
