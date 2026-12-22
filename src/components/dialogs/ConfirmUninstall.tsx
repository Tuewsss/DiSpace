import { useEffect, useRef, useState } from "react";
import { Check, PackageX } from "lucide-react";
import { useT } from "../../i18n";
import { cancelUninstall, uninstall, type ScanId, type UninstallEvent } from "../../lib/api";
import { formatBytes, formatCount, sentence } from "../../lib/format";
import { useScanStore } from "../../store/scanStore";
import type { ItemRef } from "../browser/ContextMenu";
import { WorkProgress } from "../common/WorkProgress";

type Removing = Extract<UninstallEvent, { phase: "removing" }>;
type Done = Extract<UninstallEvent, { phase: "done" }>;

interface Props {
  item: ItemRef;
  /** The uninstaller finished: the screen has to be updated. */
  onDone: (event: Done) => void;
  /** The user stopped following it; `changed` when files were already gone. */
  onStop: (changed: boolean) => void;
  /** "Mover restos para a lixeira", after an uninstall that left files. */
  onTrashLeftovers: () => void;
  onClose: () => void;
}

/**
 * Opens an uninstaller and follows it. DiSpace removes nothing here: the uninstaller (or
 * Steam) asks its own questions, and the progress is how much of the folder is gone.
 * "Cancelar" has the focus.
 */
export function ConfirmUninstall({ item, onDone, onStop, onTrashLeftovers, onClose }: Props) {
  const [stage, setStage] = useState<"ask" | "running" | "done">("ask");
  const [watchId, setWatchId] = useState<ScanId | null>(null);
  const [progress, setProgress] = useState<Removing | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const [error, setError] = useState<string | null>(null);
  const stopped = useRef(false);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  // The rescan that measures the leftovers has to end before they can be moved.
  const rescanning = useScanStore((s) => {
    const phase = s.rescanJob?.event?.phase;
    return s.rescanJob !== null && phase !== "done" && phase !== "error" && phase !== "cancelled";
  });
  const m = useT().uninstall;

  useEffect(() => {
    if (stage !== "running") closeRef.current?.focus();
  }, [stage]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && stage !== "running") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [stage, onClose]);

  const start = async () => {
    setStage("running");
    setError(null);
    try {
      const id = await uninstall(item.id, (event) => {
        if (stopped.current) return;
        if (event.phase === "removing") setProgress(event);
        else if (event.phase === "cancelled") onClose();
        else {
          setDone(event);
          setStage("done");
          onDone(event);
        }
      });
      setWatchId(id);
    } catch (err) {
      setError(String(err));
      setStage("ask");
    }
  };

  const stop = () => {
    if (watchId === null) return;
    stopped.current = true;
    void cancelUninstall(watchId);
    onStop(progress !== null && progress.removedBytes > 0);
  };

  const removing = progress !== null && progress.removedBytes > 0;
  const leftovers = done !== null && !done.gone && done.leftBytes > 0;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-veu p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="uninstall-title"
        aria-describedby={stage === "ask" ? "uninstall-note" : undefined}
        className="flex w-full max-w-[520px] flex-col gap-[18px] rounded-[20px] border border-areia-borda bg-papel-claro p-7 text-[15px] shadow-flutuante"
      >
        <div className="flex items-center gap-3.5">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-selo-fundo text-selo-texto">
            {stage === "done" ? (
              <Check size={22} strokeWidth={2.5} aria-hidden />
            ) : (
              <PackageX size={22} strokeWidth={2} aria-hidden />
            )}
          </div>
          <h2 id="uninstall-title" className="font-display text-2xl font-extrabold tracking-[-0.02em]">
            {stage === "ask" ? m.title : stage === "running" ? m.titleRunning : m.titleDone}
          </h2>
        </div>

        <div className="flex flex-col gap-1 rounded-xl bg-papel px-4 py-3.5">
          <span className="break-words font-semibold">{item.name}</span>
          <span className="font-mono text-[13px] text-argila-media">{formatBytes(item.size)}</span>
        </div>

        {stage === "ask" && (
          <p id="uninstall-note" className="text-argila-media">
            {m.note}
          </p>
        )}

        {stage === "running" && (
          <>
            <WorkProgress
              title={watchId === null ? m.opening : removing ? m.removing : m.waiting}
              text={
                removing
                  ? m.removed(
                      formatBytes(progress.removedBytes),
                      formatBytes(progress.totalBytes),
                      progress.filesLeft,
                      formatCount(progress.filesLeft),
                    )
                  : m.waitingHint
              }
              fraction={
                removing && progress.totalBytes > 0 ? Math.min(0.99, progress.removedBytes / progress.totalBytes) : null
              }
            />
            <p className="text-sm text-argila-suave">{m.stopHint}</p>
          </>
        )}

        {done !== null && (
          <p role="status" className="text-argila-media">
            {m.freed(formatBytes(done.freedBytes))}
            {leftovers && m.leftovers(formatBytes(done.leftBytes))}
          </p>
        )}

        {error !== null && (
          <p role="alert" className="rounded-xl bg-selo-fundo px-3.5 py-3 text-sm text-selo-texto">
            {sentence(m.failed(error))}
          </p>
        )}

        <div className="mt-2 flex flex-wrap justify-end gap-3">
          {stage === "running" ? (
            <button
              type="button"
              onClick={stop}
              disabled={watchId === null}
              className="btn btn-secundario rounded-xl px-[22px] py-[11px]"
            >
              {m.stop}
            </button>
          ) : (
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              className="btn btn-secundario rounded-xl px-[22px] py-[11px]"
            >
              {stage === "ask" ? m.cancel : m.close}
            </button>
          )}
          {stage === "ask" && (
            <button
              type="button"
              onClick={() => void start()}
              className="btn btn-primario rounded-xl px-[22px] py-[13px]"
            >
              {m.open}
            </button>
          )}
          {leftovers && (
            <button
              type="button"
              onClick={onTrashLeftovers}
              disabled={rescanning}
              className="btn btn-primario rounded-xl px-[22px] py-[13px]"
            >
              {m.trashLeftovers}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
