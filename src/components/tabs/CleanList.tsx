import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { useT } from "../../i18n";
import { getKnownItems, type CleanProgress, type KnownEntry, type NodeId } from "../../lib/api";
import { CATEGORY_COLOR } from "../../lib/colors";
import { formatBytes, formatCount, sentence, withoutUserFolder } from "../../lib/format";
import { useScanStore } from "../../store/scanStore";
import { ListMessage, ListRow } from "./FileList";
import { useHoverCard } from "../common/HoverCard";
import { KnownIcon } from "../common/KnownIcon";
import { WorkProgress } from "../common/WorkProgress";

const COLOR = CATEGORY_COLOR.archive;

interface Props {
  /** Bumped when the tree changes, to load again. */
  version: number;
}

/**
 * Recognized caches that can be emptied: the safe ones come checked, the ones that need care
 * come apart and unchecked. Their contents go to the Recycle Bin; the folders stay.
 */
export function CleanList({ version }: Props) {
  const clean = useScanStore((s) => s.clean);
  const notify = useScanStore((s) => s.notify);
  const [items, setItems] = useState<KnownEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<NodeId>>(new Set());
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<CleanProgress | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const hover = useHoverCard();
  const m = useT().clean;

  useEffect(() => {
    let alive = true;
    setError(null);
    getKnownItems("cache")
      .then((list) => {
        if (!alive) return;
        const shown = list.filter((entry) => entry.safety !== "keep" && entry.size > 0);
        setItems(shown);
        setSelected(new Set(shown.filter((entry) => entry.safety === "safe").map((entry) => entry.nodeId)));
      })
      .catch((err: unknown) => alive && setError(String(err)));
    return () => {
      alive = false;
    };
  }, [version]);

  if (error !== null) {
    return <ListMessage error>{sentence(m.failed(error))}</ListMessage>;
  }
  if (items === null) return <ListMessage>{m.loading}</ListMessage>;

  const chosen = items.filter((entry) => selected.has(entry.nodeId));
  const total = chosen.reduce((sum, entry) => sum + entry.size, 0);
  const everything = items.reduce((sum, entry) => sum + entry.size, 0);
  const safe = items.filter((entry) => entry.safety === "safe");
  const careful = items.filter((entry) => entry.safety === "caution");

  const toggle = (id: NodeId) => {
    setConfirming(false);
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const run = async () => {
    setBusy(true);
    setProgress(null);
    setResult(null);
    try {
      const outcome = await clean(
        chosen.map((entry) => entry.nodeId),
        setProgress,
      );
      const left = outcome.left > 0 ? m.left(formatCount(outcome.left)) : "";
      const message = m.moved(formatBytes(outcome.freedBytes), left);
      setResult(message);
      notify(message);
    } catch (err) {
      setResult(sentence(m.cleanFailed(String(err))));
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };

  const row = (entry: KnownEntry) => {
    const checked = selected.has(entry.nodeId);
    return (
      <li key={entry.nodeId} {...hover.bind({ title: entry.name, path: entry.path, lines: [entry.note] })}>
        {/* `relative` keeps the hidden checkbox (absolute) inside the row: without it, it sits
            relative to the page, stretches it and scrolls the whole window when focused. */}
        <label className="relative flex cursor-pointer items-center border-b border-areia/60 hover:bg-linha-hover">
          <input
            type="checkbox"
            checked={checked}
            onChange={() => toggle(entry.nodeId)}
            className="peer sr-only"
            aria-label={entry.name}
          />
          <span
            aria-hidden
            className={`ml-[18px] grid h-4 w-4 shrink-0 place-items-center rounded-[5px] border peer-focus-visible:ring-2 peer-focus-visible:ring-selo-texto ${
              checked ? "border-selo-texto bg-selo-texto text-papel-claro" : "border-areia-borda bg-papel-claro"
            }`}
          >
            {checked && <Check size={12} strokeWidth={3} />}
          </span>
          <div className="min-w-0 flex-1 [&>div]:border-b-0 [&>div]:pl-3">
            <ListRow
              name={entry.name}
              size={entry.size}
              whole={everything}
              color={COLOR}
              icon={<KnownIcon badge={entry} color={COLOR} />}
              subtitle={<span className="font-mono">{withoutUserFolder(entry.path)}</span>}
            />
          </div>
        </label>
      </li>
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {hover.card}
      {/* Over the whole window: leaving the tab would lose sight of the cleanup. */}
      {busy && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-veu p-6">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={m.cleaning}
            className="w-full max-w-[520px] rounded-[20px] border border-areia-borda bg-papel-claro p-7 text-[15px] shadow-flutuante"
          >
            <WorkProgress
              title={m.cleaning}
              text={
                progress === null
                  ? m.preparing
                  : m.progress(formatBytes(progress.doneBytes), formatBytes(progress.totalBytes))
              }
              fraction={progress === null || progress.totalBytes === 0 ? null : progress.doneBytes / progress.totalBytes}
              path={progress?.currentPath}
            />
          </div>
        </div>
      )}
      <div className="flex shrink-0 flex-col gap-1 border-b border-areia px-[18px] py-3.5">
        <span className="font-display text-xl font-extrabold tracking-[-0.01em]">
          {total > 0 ? m.canFree(formatBytes(total)) : m.nothingSelected}
        </span>
        <span className="text-xs text-argila-suave">{m.text}</span>
      </div>

      {items.length === 0 ? (
        <ListMessage>{m.none}</ListMessage>
      ) : (
        <ul className="min-h-0 flex-1 overflow-auto" aria-label={m.list}>
          {safe.length > 0 && <SectionTitle>{m.safe}</SectionTitle>}
          {safe.map(row)}
          {careful.length > 0 && <SectionTitle>{m.careful}</SectionTitle>}
          {careful.map(row)}
        </ul>
      )}

      <div className="flex shrink-0 flex-col gap-2 border-t border-areia px-[18px] py-3">
        {result !== null && (
          <p role="status" className="text-sm text-argila-media">
            {result}
          </p>
        )}
        {confirming ? (
          <div className="flex flex-col gap-2">
            <p className="text-sm">{m.confirm(chosen.length, formatCount(chosen.length), formatBytes(total))}</p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirming(false)}
                disabled={busy}
                className="btn btn-secundario rounded-xl px-4 py-2 text-sm"
              >
                {m.cancel}
              </button>
              <button
                type="button"
                onClick={() => void run()}
                disabled={busy}
                className="btn btn-primario rounded-xl px-4 py-2 text-sm"
              >
                {m.clean}
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            disabled={chosen.length === 0 || busy}
            className="btn btn-primario rounded-xl px-4 py-2.5 text-sm"
          >
            {m.cleanSelected}
          </button>
        )}
      </div>
    </div>
  );
}

function SectionTitle({ children }: { children: string }) {
  return (
    <li className="bg-papel px-[18px] py-2 text-xs font-semibold text-argila-suave" role="presentation">
      {children}
    </li>
  );
}
