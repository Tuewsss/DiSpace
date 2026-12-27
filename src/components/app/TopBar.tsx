import { useEffect, useState, type ReactNode } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Copy, Minus, Square, X } from "lucide-react";
import logo from "../../assets/logo-natal.svg";
import logoCreme from "../../assets/logo-natal-creme.svg";
import { useT } from "../../i18n";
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
  // Brown cat on light backgrounds, cream cat on dark ones.
  const logoSrc = useThemeStore((s) => (s.theme === "dark" ? logoCreme : logo));
  return (
    <header
      data-tauri-drag-region
      className="flex h-14 shrink-0 items-center gap-4 border-b border-areia-forte bg-areia pl-5"
    >
      <div data-tauri-drag-region className="flex items-center gap-2.5">
        <img src={logoSrc} alt="" draggable={false} data-tauri-drag-region className="h-7 w-7 object-contain" />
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
  const t = useT();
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
        aria-label={t.window.minimize}
        title={t.window.minimize}
        onClick={() => void getCurrentWindow().minimize()}
        className={`${button} hover:bg-areia-forte hover:text-argila`}
      >
        <Minus size={16} strokeWidth={1.75} aria-hidden />
      </button>
      <button
        type="button"
        aria-label={maximized ? t.window.restore : t.window.maximize}
        title={maximized ? t.window.restore : t.window.maximize}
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
        aria-label={t.common.close}
        title={t.common.close}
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
