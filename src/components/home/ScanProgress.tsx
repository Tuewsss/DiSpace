import { useCallback, useEffect, useState } from "react";
import { Check } from "lucide-react";
import type { ScanEvent } from "../../lib/api";
import { formatBytes, formatClock, formatCount, shortenPath } from "../../lib/format";
import { overlayOpen } from "../../lib/keys";
import type { ScanningEvent } from "../../store/scanStore";
import { useScanStore } from "../../store/scanStore";

/** Longest path (in characters) that fits the "Lendo agora" box without wrapping. */
const PATH_CHARS = 70;

interface Props {
  /** What is being scanned, as shown in the title: "C:" or a folder name. */
  label: string;
  event: ScanEvent | null;
  lastScanning: ScanningEvent | null;
}

/** The scanning screen: a centered card with both phases, progress, counters and current path. */
export function ScanProgress({ label, event, lastScanning }: Props) {
  const finalizing = event?.phase === "finalizing";

  let percent: number | null = null; // null = indeterminate bar, no number
  let summary: string;
  if (event?.phase === "finalizing") {
    percent = event.total > 0 ? (event.done / event.total) * 100 : 100;
    summary = `${formatCount(event.done)} de ${formatCount(event.total)} pastas organizadas`;
  } else if (lastScanning === null) {
    summary = "Preparando a leitura…";
  } else if (lastScanning.bytesTotal !== null && lastScanning.bytesTotal > 0) {
    // Never 100% while reading: the second phase still has to run.
    percent = Math.min(99, (lastScanning.bytesSeen / lastScanning.bytesTotal) * 100);
    summary = `${formatBytes(lastScanning.bytesSeen)} lidos de ${formatBytes(lastScanning.bytesTotal)} usados no disco`;
  } else {
    summary = `${formatBytes(lastScanning.bytesSeen)} lidos até agora`;
  }

  const currentPath = lastScanning?.currentPath ?? "";

  return (
    <main className="flex flex-1 items-center justify-center overflow-auto p-10">
      <section
        aria-label="Progresso do escaneamento"
        className="flex w-full max-w-[680px] flex-col gap-7 rounded-3xl border border-areia-borda bg-papel-claro p-10 shadow-flutuante"
      >
        <ol className="flex items-center gap-3" aria-label="Fases">
          <Phase state={finalizing ? "done" : "active"}>1. Lendo arquivos</Phase>
          <li aria-hidden className="h-0.5 w-6 bg-areia-forte" />
          <Phase state={finalizing ? "active" : "waiting"}>2. Organizando resultados</Phase>
        </ol>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-6">
            <h1 className="min-w-0 truncate font-display text-[34px] font-extrabold leading-[1.05] tracking-[-0.03em]">
              {finalizing ? "Organizando" : "Escaneando"} {label}
            </h1>
            {percent !== null && (
              <span className="shrink-0 font-mono text-[28px] text-destaque">{Math.floor(percent)}%</span>
            )}
          </div>
          <p className="text-argila-media" aria-live="polite">
            {summary}
          </p>
        </div>

        <div
          role="progressbar"
          aria-label={finalizing ? "Organizando resultados" : "Lendo arquivos"}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent === null ? undefined : Math.floor(percent)}
          className="relative h-3.5 overflow-hidden rounded-full bg-areia"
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

        <dl className="grid grid-cols-3 gap-3">
          <Counter label="Arquivos" value={lastScanning?.files ?? 0} />
          <Counter label="Pastas" value={lastScanning?.dirs ?? 0} />
          <Counter
            label="Sem acesso"
            value={lastScanning?.skipped ?? 0}
            hint="Pastas que o Windows não deixou ler, atalhos de pasta (junctions) e erros de leitura"
          />
        </dl>

        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold text-argila-suave">{finalizing ? "Agora" : "Lendo agora"}</span>
          {finalizing ? (
            <p className="rounded-[10px] bg-papel px-3.5 py-2.5 text-[13px] text-argila-media">
              Somando os tamanhos de cada pasta para montar o mapa.
            </p>
          ) : (
            <p
              className="truncate rounded-[10px] bg-papel px-3.5 py-2.5 font-mono text-[13px]"
              title={currentPath}
            >
              {currentPath === "" ? "…" : shortenPath(currentPath, PATH_CHARS)}
            </p>
          )}
        </div>
      </section>
    </main>
  );
}

function Phase({ state, children }: { state: "waiting" | "active" | "done"; children: string }) {
  const look = {
    active: "bg-selo-fundo text-selo-texto",
    done: "bg-areia text-argila-media",
    waiting: "bg-areia text-argila-suave",
  }[state];
  return (
    <li
      aria-current={state === "active" ? "step" : undefined}
      className={`flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[13px] font-semibold ${look}`}
    >
      {state === "active" && <span aria-hidden className="h-2 w-2 rounded-full bg-destaque" />}
      {state === "done" && <Check size={14} strokeWidth={2.5} aria-hidden />}
      {children}
    </li>
  );
}

function Counter({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <div title={hint} className="rounded-[14px] bg-papel px-4 py-3.5">
      <dt className="text-xs font-semibold text-argila-suave">{label}</dt>
      <dd className="font-mono text-xl tabular-nums">{formatCount(value)}</dd>
    </div>
  );
}

/** Top bar actions while scanning: stopwatch and "Cancelar". */
export function ScanActions() {
  const startedAt = useScanStore((s) => s.scanStartedAt);
  const scanId = useScanStore((s) => s.scanId);
  const cancelScan = useScanStore((s) => s.cancelScan);
  const [cancelling, setCancelling] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, []);

  const cancel = useCallback(() => {
    setCancelling(true);
    void cancelScan();
  }, [cancelScan]);

  // Esc cancels, as the "Cancelar" button does (once the scan has an ID to cancel).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || overlayOpen() || scanId === null || cancelling) return;
      e.preventDefault();
      cancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cancel, scanId, cancelling]);

  return (
    <div className="flex items-center gap-3.5">
      <span className="font-mono text-[13px] tabular-nums text-argila-media" aria-label="Tempo decorrido">
        {formatClock(startedAt === null ? 0 : now - startedAt)}
      </span>
      <button
        type="button"
        onClick={cancel}
        disabled={scanId === null || cancelling}
        title="Cancelar (Esc)"
        className="btn btn-aviso rounded-[10px] px-4 py-1.5 text-sm"
      >
        {cancelling ? "Cancelando…" : "Cancelar"}
      </button>
    </div>
  );
}
