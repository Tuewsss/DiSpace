import { useEffect, useRef, useState } from "react";
import { Keyboard, Settings } from "lucide-react";
import { useScanStore } from "../store/scanStore";

/** Gear button with the scan options. */
export function SettingsMenu() {
  const withAllocated = useScanStore((s) => s.withAllocated);
  const setWithAllocated = useScanStore((s) => s.setWithAllocated);
  const setShortcutsOpen = useScanStore((s) => s.setShortcutsOpen);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  // Close on a click outside or on Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current !== null && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label="Configurações"
        aria-expanded={open}
        title="Configurações"
        onClick={() => setOpen((o) => !o)}
        className={`grid h-9 w-9 place-items-center rounded-[10px] text-argila-media transition-colors hover:bg-areia-forte/60 ${
          open ? "bg-areia-forte/60" : ""
        }`}
      >
        <Settings size={18} strokeWidth={2} aria-hidden />
      </button>
      {open && (
        <div
          role="dialog"
          aria-label="Configurações"
          className="absolute right-0 top-11 z-30 w-80 rounded-[18px] border border-areia-borda bg-papel-claro p-4 shadow-flutuante"
        >
          <h2 className="font-display text-base font-bold">Configurações</h2>
          <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-xl p-2 transition-colors hover:bg-papel">
            <input
              type="checkbox"
              checked={withAllocated}
              onChange={(e) => setWithAllocated(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[var(--destaque)]"
            />
            <span>
              <span className="block text-sm font-semibold">Medir tamanho em disco</span>
              <span className="block text-[13px] leading-snug text-argila-suave">
                Mostra o espaço que cada item ocupa de verdade (compressão, arquivos só na nuvem).
                Deixa o escaneamento mais lento. Vale para o próximo escaneamento.
              </span>
            </span>
          </label>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setShortcutsOpen(true);
            }}
            className="mt-1 flex w-full items-center gap-3 rounded-xl p-2 text-left text-sm font-semibold transition-colors hover:bg-papel"
          >
            <Keyboard size={16} strokeWidth={2} aria-hidden className="text-argila-media" />
            <span className="flex-1">Atalhos de teclado</span>
            <kbd className="font-mono text-xs font-medium text-argila-suave">?</kbd>
          </button>
        </div>
      )}
    </div>
  );
}
