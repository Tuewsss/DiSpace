import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Copy, FolderOpen, PackageX, RefreshCw, Trash2, type LucideIcon } from "lucide-react";
import type { EntryKind, NodeId } from "../../lib/api";

/** The item a context menu or a trash confirmation is about. */
export interface ItemRef {
  id: NodeId;
  name: string;
  kind: EntryKind;
  size: number;
  /** A recognized game or app with a known uninstaller. */
  canUninstall: boolean;
}

interface Props {
  x: number;
  y: number;
  item: ItemRef;
  onReveal: () => void;
  onCopyPath: () => void;
  onRescan: () => void;
  onUninstall: () => void;
  onTrash: () => void;
  onClose: () => void;
}

/** Right-click menu. Closes on Escape, on any click outside, on scroll and on window blur. */
export function ContextMenu({ x, y, item, onReveal, onCopyPath, onRescan, onUninstall, onTrash, onClose }: Props) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState({ left: x, top: y });

  // Keep the menu inside the window.
  useLayoutEffect(() => {
    const el = ref.current;
    if (el === null) return;
    setPos({
      left: Math.max(4, Math.min(x, window.innerWidth - el.offsetWidth - 4)),
      top: Math.max(4, Math.min(y, window.innerHeight - el.offsetHeight - 4)),
    });
  }, [x, y]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    const onPointer = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("pointerdown", onPointer, true);
    window.addEventListener("blur", onClose);
    window.addEventListener("wheel", onClose, { passive: true });
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("pointerdown", onPointer, true);
      window.removeEventListener("blur", onClose);
      window.removeEventListener("wheel", onClose);
    };
  }, [onClose]);

  const run = (action: () => void) => () => {
    onClose();
    action();
  };
  const isDir = item.kind === "dir";
  const trashable = item.kind !== "skipped";

  return (
    <div
      ref={ref}
      role="menu"
      style={{ left: pos.left, top: pos.top }}
      onContextMenu={(e) => e.preventDefault()}
      className="fixed z-50 flex min-w-56 max-w-80 flex-col rounded-xl border border-areia-borda bg-papel-claro p-1.5 text-sm shadow-flutuante"
    >
      <div className="truncate px-2.5 pb-1.5 pt-1 text-xs font-semibold text-argila-suave" title={item.name}>
        {item.name}
      </div>
      <MenuItem icon={FolderOpen} label="Abrir no Explorer" onClick={run(onReveal)} />
      <MenuItem icon={Copy} label="Copiar caminho" onClick={run(onCopyPath)} />
      <MenuItem
        icon={RefreshCw}
        label="Re-escanear esta pasta"
        onClick={run(onRescan)}
        disabled={!isDir}
        hint={isDir ? undefined : "Só para pastas"}
      />
      <div className="mx-1 my-1 border-t border-areia" />
      {item.canUninstall && <MenuItem icon={PackageX} label="Desinstalar…" onClick={run(onUninstall)} />}
      <MenuItem
        icon={Trash2}
        label="Mover para a lixeira…"
        shortcut={trashable ? "Del" : undefined}
        onClick={run(onTrash)}
        disabled={!trashable}
        danger
        hint={trashable ? undefined : "Atalhos de pasta e itens não lidos não são removidos"}
      />
    </div>
  );
}

function MenuItem({
  icon: Icon,
  label,
  onClick,
  disabled = false,
  danger = false,
  hint,
  shortcut,
}: {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  hint?: string;
  shortcut?: string;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      disabled={disabled}
      title={hint}
      className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
        danger ? "text-selo-texto enabled:hover:bg-selo-fundo" : "text-argila enabled:hover:bg-areia"
      }`}
    >
      <Icon size={15} strokeWidth={2} aria-hidden className="shrink-0" />
      <span className="flex-1">{label}</span>
      {shortcut !== undefined && <kbd className="font-mono text-[11px] text-argila-suave">{shortcut}</kbd>}
    </button>
  );
}
