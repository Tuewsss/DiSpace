import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { EntryKind, NodeId } from "../lib/api";

/** The item a context menu or a trash confirmation is about. */
export interface ItemRef {
  id: NodeId;
  name: string;
  kind: EntryKind;
  size: number;
}

interface Props {
  x: number;
  y: number;
  item: ItemRef;
  onReveal: () => void;
  onCopyPath: () => void;
  onRescan: () => void;
  onTrash: () => void;
  onClose: () => void;
}

/** Right-click menu. Closes on Escape, on any click outside, on scroll and on window blur. */
export function ContextMenu({ x, y, item, onReveal, onCopyPath, onRescan, onTrash, onClose }: Props) {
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
      className="fixed z-50 min-w-52 rounded-md border border-slate-700 bg-slate-900 py-1 text-sm shadow-xl"
    >
      <div className="truncate px-3 py-1 text-xs text-slate-500" title={item.name}>
        {item.name}
      </div>
      <MenuItem label="Abrir no Explorer" onClick={run(onReveal)} />
      <MenuItem label="Copiar caminho" onClick={run(onCopyPath)} />
      <MenuItem
        label="Re-escanear esta pasta"
        onClick={run(onRescan)}
        disabled={!isDir}
        hint={isDir ? undefined : "Só para pastas"}
      />
      <div className="my-1 border-t border-slate-800" />
      <MenuItem
        label="Mover para a lixeira…"
        onClick={run(onTrash)}
        disabled={!trashable}
        danger
        hint={trashable ? "Delete" : "Atalhos de pasta e itens ignorados não são removidos"}
      />
    </div>
  );
}

function MenuItem({
  label,
  onClick,
  disabled = false,
  danger = false,
  hint,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  hint?: string;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      disabled={disabled}
      title={hint}
      className={`block w-full px-3 py-1.5 text-left disabled:cursor-not-allowed disabled:opacity-40 ${
        danger ? "text-rose-300 hover:bg-rose-950/60" : "hover:bg-slate-800"
      }`}
    >
      {label}
    </button>
  );
}
