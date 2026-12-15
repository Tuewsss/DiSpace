import { useEffect, useRef, useState } from "react";
import { getNode, type NodeDetails, type TrashOutcome } from "../lib/api";
import { formatBytes, formatCount } from "../lib/format";
import type { ItemRef } from "./ContextMenu";

interface Props {
  item: ItemRef;
  onConfirm: () => Promise<TrashOutcome>;
  onDone: (outcome: TrashOutcome) => void;
  onCancel: () => void;
}

/**
 * Confirmation before moving anything to the Recycle Bin, showing the full path and size.
 * "Cancelar" has the focus, so Enter never removes anything by accident.
 */
export function ConfirmTrash({ item, onConfirm, onDone, onCancel }: Props) {
  const [details, setDetails] = useState<NodeDetails | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cancelRef = useRef<HTMLButtonElement | null>(null);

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

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      onDone(await onConfirm());
    } catch (err) {
      setError(String(err));
      setBusy(false);
    }
  };

  const node = details?.node;
  const isDir = item.kind === "dir";

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="trash-title"
        className="w-full max-w-lg rounded-lg border border-slate-700 bg-slate-900 p-5 shadow-2xl"
      >
        <h2 id="trash-title" className="text-base font-semibold">
          Mover para a lixeira?
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          {isDir ? "A pasta e tudo o que há dentro dela" : "O arquivo"} vai para a Lixeira do
          Windows. Dá para restaurar de lá enquanto ela não for esvaziada.
        </p>

        <dl className="mt-4 space-y-2 rounded border border-slate-800 bg-slate-950/60 p-3 text-sm">
          <div>
            <dt className="text-xs uppercase tracking-wider text-slate-500">Caminho</dt>
            <dd className="break-all text-slate-200">{details?.path ?? item.name}</dd>
          </div>
          <div className="flex gap-6">
            <div>
              <dt className="text-xs uppercase tracking-wider text-slate-500">Tamanho</dt>
              <dd className="tabular-nums text-slate-200">{formatBytes(node?.size ?? item.size)}</dd>
            </div>
            {isDir && node !== undefined && (
              <div>
                <dt className="text-xs uppercase tracking-wider text-slate-500">Arquivos</dt>
                <dd className="tabular-nums text-slate-200">{formatCount(node.fileCount)}</dd>
              </div>
            )}
          </div>
        </dl>

        {error !== null && (
          <p className="mt-3 rounded border border-rose-800 bg-rose-950/40 p-2 text-sm text-rose-300">
            {error}
          </p>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded border border-slate-700 px-3 py-1.5 text-sm hover:bg-slate-800 disabled:opacity-40"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => void confirm()}
            disabled={busy || details === null}
            className="rounded bg-rose-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-rose-600 disabled:opacity-40"
          >
            {busy ? "Movendo…" : "Mover para a lixeira"}
          </button>
        </div>
      </div>
    </div>
  );
}
