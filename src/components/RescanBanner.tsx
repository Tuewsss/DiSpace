import { formatBytes, formatCount, formatDuration } from "../lib/format";
import { useScanStore, type RescanJob } from "../store/scanStore";

/** Progress and outcome of a folder rescan, shown above the result. */
export function RescanBanner({ job }: { job: RescanJob }) {
  const cancelRescan = useScanStore((s) => s.cancelRescan);
  const dismissRescan = useScanStore((s) => s.dismissRescan);
  const event = job.event;
  const running = event === null || event.phase === "scanning" || event.phase === "finalizing";

  let text: string;
  let tone = "border-sky-800 bg-sky-950/40 text-sky-200";
  switch (event?.phase) {
    case undefined:
      text = `Re-escaneando ${job.name}…`;
      break;
    case "scanning":
      text = `Re-escaneando ${job.name}: ${formatCount(event.files)} arquivos · ${formatBytes(event.bytesSeen)} lidos`;
      break;
    case "finalizing":
      text = `Re-escaneando ${job.name}: organizando ${formatCount(event.done)} / ${formatCount(event.total)} pastas`;
      break;
    case "done":
      text = `${job.name} re-escaneado em ${formatDuration(event.elapsedMs)}: ${formatBytes(event.totalBytes)} em ${formatCount(event.files)} arquivos`;
      tone = "border-emerald-800 bg-emerald-950/40 text-emerald-200";
      break;
    case "cancelled":
      text = `Re-escaneamento de ${job.name} cancelado; nada mudou`;
      tone = "border-slate-700 bg-slate-900 text-slate-300";
      break;
    case "error":
      text = `Não foi possível re-escanear ${job.name}: ${event.message}`;
      tone = "border-rose-800 bg-rose-950/40 text-rose-300";
      break;
  }

  return (
    <div className={`flex items-center gap-3 rounded border px-3 py-2 text-sm ${tone}`}>
      {running && <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-sky-400" />}
      <span className="min-w-0 flex-1 truncate" title={text}>
        {text}
      </span>
      {running ? (
        <button
          type="button"
          onClick={() => void cancelRescan()}
          disabled={job.scanId === null}
          className="shrink-0 rounded border border-current px-2 py-0.5 text-xs opacity-80 hover:opacity-100 disabled:opacity-40"
        >
          Cancelar
        </button>
      ) : (
        <button
          type="button"
          onClick={dismissRescan}
          className="shrink-0 rounded px-2 py-0.5 text-xs opacity-80 hover:opacity-100"
          title="Fechar"
        >
          ✕
        </button>
      )}
    </div>
  );
}
