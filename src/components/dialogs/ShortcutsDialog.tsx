import { useEffect, useRef } from "react";
import { Keyboard, X } from "lucide-react";
import { useT, type Messages } from "../../i18n";

/** Every shortcut of the app, by screen. Keys inside one entry are alternatives. */
function groups(t: Messages): { title: string; items: { keys: string[]; action: string }[] }[] {
  const m = t.shortcuts;
  return [
    {
      title: m.anyScreen,
      items: [
        { keys: ["?", "F1"], action: m.showList },
        { keys: ["Esc"], action: m.closeWindow },
      ],
    },
    {
      title: m.home,
      items: [
        { keys: ["←", "→"], action: m.switchDrive },
        { keys: ["Enter"], action: m.scanDrive },
        { keys: ["Ctrl+O"], action: m.chooseFolder },
      ],
    },
    {
      title: m.scanning,
      items: [{ keys: ["Esc"], action: m.cancelScan }],
    },
    {
      title: m.result,
      items: [
        { keys: ["↑", "↓"], action: m.moveList },
        { keys: ["Home", "End"], action: m.firstLast },
        { keys: ["Enter"], action: m.openFolder },
        { keys: ["Backspace", "Alt+←", m.mouseBack], action: m.back },
        { keys: ["Alt+→", m.mouseForward], action: m.forward },
        { keys: ["Alt+↑"], action: m.up },
        { keys: ["Esc"], action: m.deselect },
        { keys: ["Ctrl+F"], action: m.search },
        { keys: ["Ctrl+C"], action: m.copyPath },
        { keys: ["Delete"], action: m.trash },
        {
          keys: ["Ctrl+1", "Ctrl+2", "Ctrl+3", "Ctrl+4", "Ctrl+5"],
          action: m.tabs,
        },
        { keys: ["F5"], action: m.rescan },
      ],
    },
  ];
}

/** The list of keyboard shortcuts. Closes on Esc, ?, F1, the close button or a click outside. */
export function ShortcutsDialog({ onClose }: { onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const t = useT();

  useEffect(() => {
    closeRef.current?.focus();
    // Capture phase: no screen shortcut runs while the list is open.
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Tab") return;
      e.stopPropagation();
      if (e.key === "Escape" || e.key === "?" || e.key === "F1") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-veu p-6" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcuts-title"
        onMouseDown={(e) => e.stopPropagation()}
        className="flex max-h-full w-full max-w-[600px] flex-col gap-4 overflow-hidden rounded-[20px] border border-areia-borda bg-papel-claro p-7 shadow-flutuante"
      >
        <div className="flex items-center gap-3.5">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-selo-fundo text-selo-texto">
            <Keyboard size={22} strokeWidth={2} aria-hidden />
          </div>
          <h2 id="shortcuts-title" className="flex-1 font-display text-2xl font-extrabold tracking-[-0.02em]">
            {t.shortcuts.title}
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={t.shortcuts.close}
            className="btn grid h-9 w-9 place-items-center rounded-[10px] text-argila-media hover:bg-areia"
          >
            <X size={18} strokeWidth={2} aria-hidden />
          </button>
        </div>

        <div className="flex min-h-0 flex-col gap-4 overflow-auto pr-1">
          {groups(t).map((group) => (
            <section key={group.title} className="flex flex-col gap-1.5">
              <h3 className="text-xs font-semibold text-argila-suave">{group.title}</h3>
              <dl className="flex flex-col overflow-hidden rounded-xl bg-papel">
                {group.items.map((item) => (
                  <div
                    key={item.action}
                    className="flex items-center justify-between gap-4 border-b border-areia/70 px-3.5 py-2 text-sm last:border-b-0"
                  >
                    <dt>{item.action}</dt>
                    <dd className="flex shrink-0 items-center gap-1.5">
                      {item.keys.map((key) => (
                        <kbd
                          key={key}
                          className="rounded-md border border-areia-forte bg-papel-claro px-1.5 py-0.5 font-mono text-xs text-argila"
                        >
                          {key}
                        </kbd>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
