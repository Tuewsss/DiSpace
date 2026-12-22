import { Check, TriangleAlert, X } from "lucide-react";
import { useT } from "../../i18n";
import { formatBytes, formatCount, formatDuration, sentence } from "../../lib/format";
import { useScanStore, type RescanJob } from "../../store/scanStore";

/** Progress and outcome of a folder rescan, shown above the result. */
export function RescanBanner({ job }: { job: RescanJob }) {
  const t = useT();
  const m = t.rescan;
  const cancelRescan = useScanStore((s) => s.cancelRescan);
  const dismissRescan = useScanStore((s) => s.dismissRescan);
  const event = job.event;
  const running = event === null || event.phase === "scanning" || event.phase === "finalizing";

  let text: string;
  switch (event?.phase) {
    case undefined:
      text = m.starting(job.name);
      break;
    case "scanning":
      text = m.reading(job.name, formatCount(event.files), formatBytes(event.bytesSeen));
      break;
    case "finalizing":
      text = m.organizing(job.name, formatCount(event.done), formatCount(event.total));
      break;
    case "done":
      text = m.done(job.name, formatDuration(event.elapsedMs), formatBytes(event.totalBytes), formatCount(event.files));
      break;
    case "cancelled":
      text = m.cancelled(job.name);
      break;
    case "error":
      text = sentence(m.failed(job.name, event.message));
      break;
  }

  const failed = event?.phase === "error";

  return (
    <div
      role="status"
      className={`flex items-center gap-3 rounded-xl border px-3.5 py-2 text-sm ${
        failed ? "border-aviso-borda bg-selo-fundo text-selo-texto" : "border-areia-borda bg-papel-claro text-argila"
      }`}
    >
      {running && <span aria-hidden className="h-2 w-2 shrink-0 rounded-full bg-destaque motion-safe:animate-pulse" />}
      {event?.phase === "done" && <Check size={16} strokeWidth={2.5} aria-hidden className="shrink-0 text-destaque" />}
      {failed && <TriangleAlert size={16} strokeWidth={2} aria-hidden className="shrink-0" />}
      <span className="min-w-0 flex-1 truncate" title={text}>
        {text}
      </span>
      {running ? (
        <button
          type="button"
          onClick={() => void cancelRescan()}
          disabled={job.scanId === null}
          className="btn btn-aviso shrink-0 rounded-[9px] px-3 py-1 text-xs"
        >
          {t.scanning.cancel}
        </button>
      ) : (
        <button
          type="button"
          onClick={dismissRescan}
          aria-label={t.common.closeNotice}
          title={t.common.close}
          className="btn grid h-7 w-7 shrink-0 place-items-center rounded-lg text-argila-suave hover:bg-areia"
        >
          <X size={15} strokeWidth={2} aria-hidden />
        </button>
      )}
    </div>
  );
}
