import { useEffect, useRef, useState } from "react";
import { ShieldCheck, Trash2 } from "lucide-react";
import { getNode, isBlockedByDefender, openRansomwareSettings, type NodeDetails, type TrashOutcome } from "../lib/api";
import { formatBytes, formatCount, sentence } from "../lib/format";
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
  const facts = [
    details?.path ?? item.name,
    formatBytes(node?.size ?? item.size),
    item.kind === "dir" && node !== undefined ? `${formatCount(node.fileCount)} arquivos` : null,
  ].filter((fact) => fact !== null);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-argila/40 p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="trash-title"
        aria-describedby="trash-note"
        className="flex w-full max-w-[560px] flex-col gap-[18px] rounded-[20px] border border-areia-borda bg-papel-claro p-7 text-[15px] shadow-flutuante"
      >
        <div className="flex items-center gap-3.5">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-selo-fundo text-selo-texto">
            <Trash2 size={22} strokeWidth={2} aria-hidden />
          </div>
          <h2 id="trash-title" className="font-display text-2xl font-extrabold tracking-[-0.02em]">
            Mover para a lixeira?
          </h2>
        </div>

        <div className="flex flex-col gap-1 rounded-xl bg-papel px-4 py-3.5">
          <span className="break-words font-semibold">{item.name}</span>
          <span className="break-all font-mono text-[13px] text-argila-media">{facts.join(" · ")}</span>
        </div>

        <p id="trash-note" className="text-argila-media">
          Nada é apagado de vez: você pode restaurar tudo pela Lixeira do Windows.
        </p>

        {error !== null && (
          <div role="alert" className="flex flex-col gap-2.5 rounded-xl bg-selo-fundo px-3.5 py-3 text-sm text-selo-texto">
            <p className="break-words [overflow-wrap:anywhere]">{sentence(`Não deu para mover: ${error}`)}</p>
            {isBlockedByDefender(error) && (
              <>
                <p className="text-argila-media">
                  Em Segurança do Windows, abra “Proteção contra ransomware” › “Permitir um aplicativo pelo Acesso
                  controlado a pastas” e adicione o DiSpace.
                </p>
                <button
                  type="button"
                  onClick={() => openRansomwareSettings().catch((err: unknown) => setError(String(err)))}
                  className="btn btn-aviso self-start rounded-[10px] px-3.5 py-2 text-[13px]"
                >
                  <ShieldCheck size={16} strokeWidth={2} aria-hidden />
                  Abrir proteção contra ransomware
                </button>
              </>
            )}
          </div>
        )}

        <div className="mt-2 flex justify-end gap-3">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="btn btn-secundario rounded-xl px-[22px] py-[11px]"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => void confirm()}
            disabled={busy || details === null}
            className="btn btn-primario rounded-xl px-[22px] py-[13px]"
          >
            {busy ? "Movendo…" : "Mover para a lixeira"}
          </button>
        </div>
      </div>
    </div>
  );
}
