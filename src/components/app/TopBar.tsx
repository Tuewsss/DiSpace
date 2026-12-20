import { useEffect, useState, type ReactNode } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Copy, Minus, Square, X } from "lucide-react";
import logoCreme from "../../assets/logo-creme.png";
import logoTerracota from "../../assets/logo-terracota.png";
import { useThemeStore } from "../../store/themeStore";

interface Props {
  /** Shown right after the name (drive pill, status). */
  left?: ReactNode;
  /** Actions on the right, before the window buttons. */
  right?: ReactNode;
}

/**
 * The bar on top of every screen: logo, name, per-screen actions and the window buttons.
 * The window has no Windows title bar (`decorations: false`), so this bar is also where it is
 * dragged from and double-clicked to maximize. Only elements marked `data-tauri-drag-region`
 * drag the window (not their children), so the empty parts carry the mark.
 */
export function TopBar({ left, right }: Props) {
  // Design guide: terracotta logo on light backgrounds, cream logo on dark ones.
  const logo = useThemeStore((s) => (s.theme === "dark" ? logoCreme : logoTerracota));
  return (
    <header
      data-tauri-drag-region
      className="flex h-14 shrink-0 items-center gap-4 border-b border-areia-forte bg-areia pl-5"
    >
      <div data-tauri-drag-region className="flex items-center gap-2.5">
        <img src={logo} alt="" draggable={false} data-tauri-drag-region className="h-7 w-[26px] object-contain" />
        <span data-tauri-drag-region className="font-display text-[19px] font-extrabold tracking-[-0.02em]">
          DiSpace
        </span>
      </div>
      {left}
      <div data-tauri-drag-region className="h-full flex-1" />
      {right !== undefined && <div className="flex items-center gap-2">{right}</div>}
      <WindowButtons />
    </header>
  );
}

/** Minimize, maximize/restore and close, in the Windows layout but with the app's colors. */
function WindowButtons() {
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    const win = getCurrentWindow();
    const sync = () => void win.isMaximized().then(setMaximized).catch(() => undefined);
    sync();
    const unlisten = win.onResized(sync);
    return () => void unlisten.then((stop) => stop());
  }, []);

  const button = "grid h-full w-[46px] place-items-center text-argila-media transition-colors";
  return (
    // Above the dialogs' backdrop (z-50), so the window can always be closed or moved aside.
    <div className="relative z-[60] flex h-full self-stretch">
      <button
        type="button"
        aria-label="Minimizar"
        title="Minimizar"
        onClick={() => void getCurrentWindow().minimize()}
        className={`${button} hover:bg-areia-forte hover:text-argila`}
      >
        <Minus size={16} strokeWidth={1.75} aria-hidden />
      </button>
      <button
        type="button"
        aria-label={maximized ? "Restaurar" : "Maximizar"}
        title={maximized ? "Restaurar" : "Maximizar"}
        onClick={() => void getCurrentWindow().toggleMaximize()}
        className={`${button} hover:bg-areia-forte hover:text-argila`}
      >
        {maximized ? (
          <Copy size={13} strokeWidth={1.75} className="-scale-x-100" aria-hidden />
        ) : (
          <Square size={12} strokeWidth={1.75} aria-hidden />
        )}
      </button>
      <button
        type="button"
        aria-label="Fechar"
        title="Fechar"
        onClick={() => void getCurrentWindow().close()}
        className={`${button} hover:bg-destaque hover:text-sobre-destaque`}
      >
        <X size={17} strokeWidth={1.75} aria-hidden />
      </button>
    </div>
  );
}

/** Monospace pill with the drive or folder being looked at ("C: 476 GB"). */
export function DrivePill({ children, onClick, title }: { children: ReactNode; onClick?: () => void; title?: string }) {
  const className =
    "rounded-[10px] border border-areia-forte bg-papel-claro px-3 py-1 font-mono text-[13px] text-argila";
  if (onClick === undefined) return <span className={className}>{children}</span>;
  return (
    <button type="button" onClick={onClick} title={title} className={`${className} transition-colors hover:border-borda-botao`}>
      {children}
    </button>
  );
}
