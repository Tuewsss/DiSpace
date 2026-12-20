import { useEffect, useRef, useState } from "react";
import { PackageX, ShieldAlert, ShieldCheck, Trash2, TriangleAlert, type LucideIcon } from "lucide-react";
import {
  getNode,
  isBlockedByDefender,
  openRansomwareSettings,
  type CleanOutcome,
  type NodeDetails,
  type TrashOutcome,
  type Verdict,
} from "../../lib/api";
import { formatBytes, formatCount, sentence } from "../../lib/format";
import type { ItemRef } from "../browser/ContextMenu";

interface Props {
  item: ItemRef;
  onTrash: () => Promise<TrashOutcome>;
  /** Empties the item (a recognized cache): its contents go to the Recycle Bin. */
  onClean: () => Promise<CleanOutcome>;
  onUninstall: () => Promise<void>;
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

const TITLE: Record<Mode, string> = {
  trash: "Mover para a lixeira?",
  caution: "Mover para a lixeira?",
  clean: "Esvaziar esta pasta?",
  keep: "Este item é protegido",
};

const ICON: Record<Mode, LucideIcon> = {
  trash: Trash2,
  caution: TriangleAlert,
  clean: Trash2,
  keep: ShieldAlert,
};

/** "Dead by Daylight", "faz parte de Dead by Daylight", "contém Windows". */
function whose(verdict: Verdict): string {
  if (verdict.relation === "partOf") return `faz parte de ${verdict.name}`;
  if (verdict.relation === "holds") return `contém ${verdict.name}`;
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

  const run = async (action: () => Promise<string>) => {
    setBusy(true);
    setError(null);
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
    item.kind === "dir" && node !== undefined ? `${formatCount(node.fileCount)} arquivos` : null,
  ].filter((fact) => fact !== null);
  const Icon = ICON[mode];

  const trash = () =>
    run(async () => `${formatBytes((await onTrash()).freedBytes)} movidos para a lixeira`);
  const clean = () =>
    run(async () => {
      const outcome = await onClean();
      const left = outcome.left > 0 ? ` · ${formatCount(outcome.left)} em uso ficaram` : "";
      return `${formatBytes(outcome.freedBytes)} movidos para a lixeira${left}`;
    });
  const openUninstaller = () =>
    run(async () => {
      await onUninstall();
      return "Desinstalador aberto. Quando terminar, re-escaneie a pasta para ver o espaço liberado";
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
            {TITLE[mode]}
          </h2>
        </div>

        <div className="flex flex-col gap-1 rounded-xl bg-papel px-4 py-3.5">
          <span className="break-words font-semibold">{item.name}</span>
          <span className="break-all font-mono text-[13px] text-argila-media">{facts.join(" · ")}</span>
        </div>

        {verdict !== null && mode !== "trash" && mode !== "clean" && (
          <div className="flex flex-col gap-1 rounded-xl bg-selo-fundo px-4 py-3 text-sm text-selo-texto">
            <span className="font-semibold">
              {mode === "keep" ? "Não mexer" : "Cuidado"}: {whose(verdict)}
            </span>
            {verdict.note !== null && <span className="text-argila-media">{verdict.note}</span>}
          </div>
        )}

        <p id="trash-note" className="text-argila-media">
          {mode === "keep"
            ? "O DiSpace não move isso para a lixeira, para não quebrar o Windows ou um programa."
            : mode === "clean"
              ? "O conteúdo vai para a Lixeira e a pasta continua, porque o programa precisa dela. O que estiver em uso fica."
              : verdict?.canUninstall === true
                ? "O melhor é desinstalar: assim nada fica para trás. Mover para a lixeira também funciona, mas pode deixar restos."
                : "Nada é apagado de vez: você pode restaurar tudo pela Lixeira do Windows."}
        </p>

        {error !== null && (
          <div role="alert" className="flex flex-col gap-2.5 rounded-xl bg-selo-fundo px-3.5 py-3 text-sm text-selo-texto">
            <p className="break-words [overflow-wrap:anywhere]">
              {sentence(`Não deu para ${mode === "clean" ? "esvaziar" : "continuar"}: ${error}`)}
            </p>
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

        <div className="mt-2 flex flex-wrap justify-end gap-3">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="btn btn-secundario rounded-xl px-[22px] py-[11px]"
          >
            {mode === "keep" ? "Fechar" : "Cancelar"}
          </button>
          {mode === "clean" && (
            <button
              type="button"
              onClick={() => void clean()}
              disabled={busy}
              className="btn btn-primario rounded-xl px-[22px] py-[13px]"
            >
              {busy ? "Esvaziando…" : "Esvaziar pasta"}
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
              {busy ? "Movendo…" : mode === "caution" ? "Mover mesmo assim" : "Mover para a lixeira"}
            </button>
          )}
          {mode === "caution" && verdict?.canUninstall === true && (
            <button
              type="button"
              onClick={() => void openUninstaller()}
              disabled={busy}
              className="btn btn-primario rounded-xl px-[22px] py-[13px]"
            >
              <PackageX size={17} strokeWidth={2} aria-hidden />
              Desinstalar
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
