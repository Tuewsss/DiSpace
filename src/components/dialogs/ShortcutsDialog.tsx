import { useEffect, useRef } from "react";
import { Keyboard, X } from "lucide-react";

/** Every shortcut of the app, by screen. Keys inside one entry are alternatives. */
const GROUPS: { title: string; items: { keys: string[]; action: string }[] }[] = [
  {
    title: "Em qualquer tela",
    items: [
      { keys: ["?", "F1"], action: "Mostrar esta lista" },
      { keys: ["Esc"], action: "Fechar janela ou menu" },
    ],
  },
  {
    title: "Início",
    items: [
      { keys: ["←", "→"], action: "Trocar de disco" },
      { keys: ["Enter"], action: "Escanear o disco escolhido" },
      { keys: ["Ctrl+O"], action: "Escolher uma pasta" },
    ],
  },
  {
    title: "Escaneando",
    items: [{ keys: ["Esc"], action: "Cancelar o escaneamento" }],
  },
  {
    title: "Resultado",
    items: [
      { keys: ["↑", "↓"], action: "Andar pela lista" },
      { keys: ["Home", "End"], action: "Primeiro e último item" },
      { keys: ["Enter"], action: "Abrir a pasta escolhida" },
      { keys: ["Backspace", "Alt+←", "Mouse ◀"], action: "Voltar" },
      { keys: ["Alt+→", "Mouse ▶"], action: "Avançar" },
      { keys: ["Alt+↑"], action: "Ir para a pasta de cima" },
      { keys: ["Esc"], action: "Tirar a seleção" },
      { keys: ["Ctrl+F"], action: "Buscar por nome em toda a análise" },
      { keys: ["Ctrl+C"], action: "Copiar o caminho do item" },
      { keys: ["Delete"], action: "Mover o item para a lixeira" },
      {
        keys: ["Ctrl+1", "Ctrl+2", "Ctrl+3", "Ctrl+4", "Ctrl+5"],
        action: "Resumo, Pastas, Arquivos, Jogos e apps, Limpar",
      },
      { keys: ["F5"], action: "Escanear de novo" },
    ],
  },
];

/** The list of keyboard shortcuts. Closes on Esc, ?, F1, the close button or a click outside. */
export function ShortcutsDialog({ onClose }: { onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement | null>(null);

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
            Atalhos de teclado
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="btn grid h-9 w-9 place-items-center rounded-[10px] text-argila-media hover:bg-areia"
          >
            <X size={18} strokeWidth={2} aria-hidden />
          </button>
        </div>

        <div className="flex min-h-0 flex-col gap-4 overflow-auto pr-1">
          {GROUPS.map((group) => (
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
