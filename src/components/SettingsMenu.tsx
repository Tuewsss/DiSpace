import { useEffect, useRef, useState } from "react";
import { getVersion } from "@tauri-apps/api/app";
import { Keyboard, Monitor, Moon, RefreshCw, Settings, Sun } from "lucide-react";
import { useScanStore } from "../store/scanStore";
import { useThemeStore, type ThemePreference } from "../store/themeStore";
import { useUpdateStore, type UpdateStatus } from "../store/updateStore";

/** Result of the last update check, under the "Procurar atualizações" button. */
function updateLine(status: UpdateStatus, version: string | null): string | null {
  switch (status.kind) {
    case "checking":
      return "Procurando…";
    case "upToDate":
      return version !== null ? `Você já tem a versão mais recente (${version}).` : "Você já tem a versão mais recente.";
    case "available":
      return `Versão ${status.version} disponível. Use o aviso no topo para instalar.`;
    case "installing":
      return `Instalando a versão ${status.version}…`;
    case "error":
      return status.message;
    case "idle":
      return version !== null ? `Versão instalada: ${version}.` : null;
  }
}

const THEME_OPTIONS: { value: ThemePreference; label: string; Icon: typeof Monitor }[] = [
  { value: "system", label: "Sistema", Icon: Monitor },
  { value: "light", label: "Claro", Icon: Sun },
  { value: "dark", label: "Escuro", Icon: Moon },
];

/** Three-way switch: follow Windows, light ("Terra") or dark ("Argila"). Remembered between runs. */
function ThemePicker() {
  const preference = useThemeStore((s) => s.preference);
  const setPreference = useThemeStore((s) => s.setPreference);
  return (
    <div className="mt-2 px-2">
      <div role="radiogroup" aria-labelledby="theme-label" className="flex gap-1 rounded-xl bg-papel p-1">
        {THEME_OPTIONS.map(({ value, label, Icon }) => {
          const checked = preference === value;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={checked}
              onClick={() => setPreference(value)}
              className={`btn flex-1 gap-1.5 rounded-[9px] border px-2 py-1.5 text-[13px] ${
                checked ? "border-areia-forte bg-papel-claro text-argila" : "border-transparent text-argila-suave hover:text-argila"
              }`}
            >
              <Icon size={14} strokeWidth={2} aria-hidden />
              {label}
            </button>
          );
        })}
      </div>
      <p className="m-0 pt-1.5 text-[13px] leading-snug text-argila-suave">
        {preference === "system" ? "Segue o modo claro ou escuro do Windows." : "Fica assim mesmo se o Windows mudar."}
      </p>
    </div>
  );
}

/** Gear button with the scan options. */
export function SettingsMenu() {
  const withAllocated = useScanStore((s) => s.withAllocated);
  const setWithAllocated = useScanStore((s) => s.setWithAllocated);
  const setShortcutsOpen = useScanStore((s) => s.setShortcutsOpen);
  const updateStatus = useUpdateStore((s) => s.status);
  const checkOnStart = useUpdateStore((s) => s.checkOnStart);
  const setCheckOnStart = useUpdateStore((s) => s.setCheckOnStart);
  const checkForUpdate = useUpdateStore((s) => s.checkForUpdate);
  const [open, setOpen] = useState(false);
  const [version, setVersion] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    getVersion()
      .then(setVersion)
      .catch(() => setVersion(null));
  }, []);

  const busy = updateStatus.kind === "checking" || updateStatus.kind === "installing";
  const line = updateLine(updateStatus, version);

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

          <h3 id="theme-label" className="mt-3 border-t border-areia-borda pt-3 text-sm font-bold">
            Tema
          </h3>
          <ThemePicker />

          <h3 className="mt-3 border-t border-areia-borda pt-3 text-sm font-bold">Atualizações</h3>
          <label className="mt-1 flex cursor-pointer items-start gap-3 rounded-xl p-2 transition-colors hover:bg-papel">
            <input
              type="checkbox"
              checked={checkOnStart}
              onChange={(e) => setCheckOnStart(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[var(--destaque)]"
            />
            <span>
              <span className="block text-sm font-semibold">Procurar atualizações ao abrir</span>
              <span className="block text-[13px] leading-snug text-argila-suave">
                Consulta o GitHub para saber se há versão nova. Nada sobre os seus arquivos é enviado. A instalação
                só acontece quando você pedir.
              </span>
            </span>
          </label>
          <button
            type="button"
            onClick={() => void checkForUpdate(true)}
            disabled={busy}
            className="mt-1 flex w-full items-center gap-3 rounded-xl p-2 text-left text-sm font-semibold transition-colors hover:bg-papel disabled:cursor-default disabled:opacity-60"
          >
            <RefreshCw
              size={16}
              strokeWidth={2}
              aria-hidden
              className={`text-argila-media ${updateStatus.kind === "checking" ? "motion-safe:animate-spin" : ""}`}
            />
            <span className="flex-1">Procurar atualizações</span>
          </button>
          {line !== null && (
            <p role="status" className="m-0 px-2 pt-0.5 text-[13px] leading-snug text-argila-suave">
              {line}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
