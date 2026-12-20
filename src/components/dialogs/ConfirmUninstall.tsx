import { useEffect, useRef, useState } from "react";
import { PackageX } from "lucide-react";
import { formatBytes, sentence } from "../../lib/format";
import type { ItemRef } from "../browser/ContextMenu";

interface Props {
  item: ItemRef;
  onConfirm: () => Promise<void>;
  onDone: () => void;
  onCancel: () => void;
}

/**
 * Before opening an uninstaller. DiSpace removes nothing here: the uninstaller (or Steam)
 * asks its own questions. "Cancelar" has the focus.
 */
export function ConfirmUninstall({ item, onConfirm, onDone, onCancel }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cancelRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    cancelRef.current?.focus();
  }, []);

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
      await onConfirm();
      onDone();
    } catch (err) {
      setError(String(err));
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-veu p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="uninstall-title"
        aria-describedby="uninstall-note"
        className="flex w-full max-w-[520px] flex-col gap-[18px] rounded-[20px] border border-areia-borda bg-papel-claro p-7 text-[15px] shadow-flutuante"
      >
        <div className="flex items-center gap-3.5">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-selo-fundo text-selo-texto">
            <PackageX size={22} strokeWidth={2} aria-hidden />
          </div>
          <h2 id="uninstall-title" className="font-display text-2xl font-extrabold tracking-[-0.02em]">
            Desinstalar?
          </h2>
        </div>

        <div className="flex flex-col gap-1 rounded-xl bg-papel px-4 py-3.5">
          <span className="break-words font-semibold">{item.name}</span>
          <span className="font-mono text-[13px] text-argila-media">{formatBytes(item.size)}</span>
        </div>

        <p id="uninstall-note" className="text-argila-media">
          O desinstalador do programa vai abrir (a Steam, no caso de jogos da Steam). Siga os passos dele; o
          Windows pode pedir permissão de administrador. Quando terminar, re-escaneie a pasta para ver o espaço
          liberado.
        </p>

        {error !== null && (
          <p role="alert" className="rounded-xl bg-selo-fundo px-3.5 py-3 text-sm text-selo-texto">
            {sentence(`Não deu para desinstalar: ${error}`)}
          </p>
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
            disabled={busy}
            className="btn btn-primario rounded-xl px-[22px] py-[13px]"
          >
            {busy ? "Abrindo…" : "Abrir desinstalador"}
          </button>
        </div>
      </div>
    </div>
  );
}
