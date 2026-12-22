import { useEffect, useRef, useState } from "react";
import { PackageX, ShieldAlert, ShieldCheck, Trash2, TriangleAlert, type LucideIcon } from "lucide-react";
import {
  getNode,
  isBlockedByDefender,
  openRansomwareSettings,
  type CleanOutcome,
  type CleanProgress,
  type NodeDetails,
  type TrashOutcome,
  type Verdict,
} from "../../lib/api";
import { useT, type Messages } from "../../i18n";
import { formatBytes, formatCount, sentence } from "../../lib/format";
import type { ItemRef } from "../browser/ContextMenu";
import { WorkProgress } from "../common/WorkProgress";

interface Props {
  item: ItemRef;
  onTrash: () => Promise<TrashOutcome>;
  /** Empties the item (a recognized cache): its contents go to the Recycle Bin. */
  onClean: (onProgress: (progress: CleanProgress) => void) => Promise<CleanOutcome>;
  /** Leaves this dialog for the uninstall one. */
  onUninstall: () => void;
  /** Done: what to tell the user. */
  onDone: (message: string) => void;
  onCancel: () => void;
}

/** What the dialog offers, from what recognition says about the item. */
type Mode = "trash" | "caution" | "clean" | "keep";

function modeOf(details: NodeDetails | null): Mode {
  const verdict = details?.verdict ?? null;
  if (verdict === null) return "trash";
  if (verdict.safety === "keep") return "keep";
  if (verdict.relation === "own" && verdict.kind === "cache" && details?.node.kind === "dir") return "clean";
  return verdict.safety === "caution" ? "caution" : "trash";
}

const ICON: Record<Mode, LucideIcon> = {
  trash: Trash2,
  caution: TriangleAlert,
  clean: Trash2,
  keep: ShieldAlert,
};

/** "Dead by Daylight", "faz parte de Dead by Daylight", "contém Windows". */
function whose(t: Messages, verdict: Verdict): string {
  if (verdict.relation === "partOf") return t.trash.partOf(verdict.name);
  if (verdict.relation === "holds") return t.trash.holds(verdict.name);
  return verdict.name;
}

/**
 * Confirmation before anything goes to the Recycle Bin, showing the full path and size.
 * Parts of Windows are refused, items that need care say why (and offer the uninstaller for
 * games and apps), and recognized caches are emptied instead of removed. "Cancelar" has the
 * focus, so Enter never removes anything by accident.
 */
export function ConfirmTrash({ item, onTrash, onClean, onUninstall, onDone, onCancel }: Props) {
  const [details, setDetails] = useState<NodeDetails | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<CleanProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const cancelRef = useRef<HTMLButtonElement | null>(null);
  const t = useT();
  const m = t.trash;

  useEffect(() => {
    cancelRef.current?.focus();
    getNode(item.id)
      .then(setDetails)
      .catch((err: unknown) => setError(String(err)));
  }, [item.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) {
        e.stopPropagation();
        onCancel();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [busy, onCancel]);

  const run = async (action: () => Promise<string>) => {
    setBusy(true);
    setError(null);
    setProgress(null);
    try {
      onDone(await action());
    } catch (err) {
      setError(String(err));
      setBusy(false);
    }
  };

  const mode = modeOf(details);
  const verdict = details?.verdict ?? null;
  const node = details?.node;
  const facts = [
    details?.path ?? item.name,
    formatBytes(node?.size ?? item.size),
    item.kind === "dir" && node !== undefined ? m.files(formatCount(node.fileCount)) : null,
  ].filter((fact) => fact !== null);
  const Icon = ICON[mode];

  const trash = () => run(async () => m.moved(formatBytes((await onTrash()).freedBytes)));
  const clean = () =>
    run(async () => {
      const outcome = await onClean(setProgress);
      const left = outcome.left > 0 ? m.left(formatCount(outcome.left)) : "";
      return m.moved(formatBytes(outcome.freedBytes)) + left;
    });

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-veu p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="trash-title"
        aria-describedby="trash-note"
        className="flex w-full max-w-[560px] flex-col gap-[18px] rounded-[20px] border border-areia-borda bg-papel-claro p-7 text-[15px] shadow-flutuante"
      >
        <div className="flex items-center gap-3.5">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-selo-fundo text-selo-texto">
            <Icon size={22} strokeWidth={2} aria-hidden />
          </div>
          <h2 id="trash-title" className="font-display text-2xl font-extrabold tracking-[-0.02em]">
            {m.title[mode]}
          </h2>
        </div>

        <div className="flex flex-col gap-1 rounded-xl bg-papel px-4 py-3.5">
          <span className="break-words font-semibold">{item.name}</span>
          <span className="break-all font-mono text-[13px] text-argila-media">{facts.join(" · ")}</span>
        </div>

        {verdict !== null && mode !== "trash" && mode !== "clean" && (
          <div className="flex flex-col gap-1 rounded-xl bg-selo-fundo px-4 py-3 text-sm text-selo-texto">
            <span className="font-semibold">
              {mode === "keep" ? m.keep : m.caution}: {whose(t, verdict)}
            </span>
            {verdict.note !== null && <span className="text-argila-media">{verdict.note}</span>}
          </div>
        )}

        {busy && (
          <WorkProgress
            title={mode === "clean" ? m.emptying : m.moving}
            text={
              progress === null
                ? m.movingHint
                : m.progress(formatBytes(progress.doneBytes), formatBytes(progress.totalBytes))
            }
            fraction={progress === null || progress.totalBytes === 0 ? null : progress.doneBytes / progress.totalBytes}
            path={progress?.currentPath}
          />
        )}

        <p id="trash-note" hidden={busy} className="text-argila-media">
          {mode === "keep"
            ? m.noteKeep
            : mode === "clean"
              ? m.noteClean
              : verdict?.canUninstall === true
                ? m.noteUninstall
                : m.noteTrash}
        </p>

        {error !== null && (
          <div role="alert" className="flex flex-col gap-2.5 rounded-xl bg-selo-fundo px-3.5 py-3 text-sm text-selo-texto">
            <p className="break-words [overflow-wrap:anywhere]">
              {sentence(mode === "clean" ? m.failedClean(error) : m.failed(error))}
            </p>
            {isBlockedByDefender(error) && (
              <>
                <p className="text-argila-media">{m.defenderHint}</p>
                <button
                  type="button"
                  onClick={() => openRansomwareSettings().catch((err: unknown) => setError(String(err)))}
                  className="btn btn-aviso self-start rounded-[10px] px-3.5 py-2 text-[13px]"
                >
                  <ShieldCheck size={16} strokeWidth={2} aria-hidden />
                  {m.openRansomware}
                </button>
              </>
            )}
          </div>
        )}

        <div hidden={busy} className={busy ? undefined : "mt-2 flex flex-wrap justify-end gap-3"}>
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="btn btn-secundario rounded-xl px-[22px] py-[11px]"
          >
            {mode === "keep" ? m.close : m.cancel}
          </button>
          {mode === "clean" && (
            <button
              type="button"
              onClick={() => void clean()}
              disabled={busy}
              className="btn btn-primario rounded-xl px-[22px] py-[13px]"
            >
              {m.emptyFolder}
            </button>
          )}
          {(mode === "trash" || mode === "caution") && (
            <button
              type="button"
              onClick={() => void trash()}
              disabled={busy || details === null}
              className={`btn rounded-xl px-[22px] py-[13px] ${
                verdict?.canUninstall === true ? "btn-secundario" : "btn-primario"
              }`}
            >
              {mode === "caution" ? m.moveAnyway : m.move}
            </button>
          )}
          {mode === "caution" && verdict?.canUninstall === true && (
            <button
              type="button"
              onClick={onUninstall}
              disabled={busy}
              className="btn btn-primario rounded-xl px-[22px] py-[13px]"
            >
              <PackageX size={17} strokeWidth={2} aria-hidden />
              {m.uninstall}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
