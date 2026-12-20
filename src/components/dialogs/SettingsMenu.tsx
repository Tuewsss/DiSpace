import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { getVersion } from "@tauri-apps/api/app";
import { openUrl } from "@tauri-apps/plugin-opener";
import {
  BookOpen,
  History,
  Info,
  Keyboard,
  Monitor,
  Moon,
  Palette,
  RefreshCw,
  ScanSearch,
  Settings,
  Sun,
  Trash2,
  X,
  type LucideIcon,
} from "lucide-react";
import { sentence } from "../../lib/format";
import { useScanStore } from "../../store/scanStore";
import { useThemeStore, type ThemePreference } from "../../store/themeStore";
import { useUpdateStore, type UpdateStatus } from "../../store/updateStore";

const DOCS_URL = "https://dispace.pages.dev/docs/";

type SectionId = "scan" | "history" | "theme" | "updates" | "about";

const SECTIONS: { id: SectionId; label: string; Icon: LucideIcon }[] = [
  { id: "scan", label: "Escaneamento", Icon: ScanSearch },
  { id: "history", label: "Histórico", Icon: History },
  { id: "theme", label: "Aparência", Icon: Palette },
  { id: "updates", label: "Atualizações", Icon: RefreshCw },
  { id: "about", label: "Sobre", Icon: Info },
];

/** Gear button; opens the settings screen. */
export function SettingsMenu() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label="Configurações"
        title="Configurações"
        onClick={() => setOpen(true)}
        className={`grid h-9 w-9 place-items-center rounded-[10px] text-argila-media transition-colors hover:bg-areia-forte/60 ${
          open ? "bg-areia-forte/60" : ""
        }`}
      >
        <Settings size={18} strokeWidth={2} aria-hidden />
      </button>
      {/* In a portal: the top bar must not clip or stack over it. */}
      {open && createPortal(<SettingsDialog onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

/**
 * Every setting, by section, in a window over the app. Closes on Esc, the close button or a
 * click outside. Sections are listed on the left, so new ones fit without a long scroll.
 */
function SettingsDialog({ onClose }: { onClose: () => void }) {
  const [section, setSection] = useState<SectionId>("scan");
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const setShortcutsOpen = useScanStore((s) => s.setShortcutsOpen);

  useEffect(() => {
    closeRef.current?.focus();
    // Capture phase: no screen shortcut runs while the settings are open.
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Tab") return;
      e.stopPropagation();
      if (e.key === "Escape") {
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
        aria-labelledby="settings-title"
        onMouseDown={(e) => e.stopPropagation()}
        className="flex h-[560px] max-h-full w-full max-w-[780px] flex-col overflow-hidden rounded-[20px] border border-areia-borda bg-papel-claro shadow-flutuante"
      >
        <div className="flex shrink-0 items-center gap-3.5 border-b border-areia px-6 py-4">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-selo-fundo text-selo-texto">
            <Settings size={20} strokeWidth={2} aria-hidden />
          </div>
          <h2 id="settings-title" className="flex-1 font-display text-2xl font-extrabold tracking-[-0.02em]">
            Configurações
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

        <div className="flex min-h-0 flex-1">
          <nav aria-label="Seções" className="flex w-52 shrink-0 flex-col gap-0.5 border-r border-areia bg-papel p-3">
            {SECTIONS.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                aria-current={section === id ? "page" : undefined}
                onClick={() => setSection(id)}
                className={`btn flex items-center justify-start gap-2.5 rounded-[10px] px-3 py-2 text-left text-sm ${
                  section === id
                    ? "bg-papel-claro font-semibold text-argila"
                    : "text-argila-media hover:bg-papel-claro/60 hover:text-argila"
                }`}
              >
                <Icon size={16} strokeWidth={2} aria-hidden />
                {label}
              </button>
            ))}
          </nav>

          <div className="min-h-0 flex-1 overflow-auto px-7 py-5">
            {section === "scan" && <ScanSettings />}
            {section === "history" && <HistorySettings />}
            {section === "theme" && <ThemeSettings />}
            {section === "updates" && <UpdateSettings />}
            {section === "about" && (
              <AboutSettings
                onShortcuts={() => {
                  onClose();
                  setShortcutsOpen(true);
                }}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function SectionTitle({ children, hint }: { children: string; hint?: string }) {
  return (
    <div className="mb-3">
      <h3 className="font-display text-lg font-bold">{children}</h3>
      {hint !== undefined && <p className="m-0 text-[13px] text-argila-suave">{hint}</p>}
    </div>
  );
}

/** A checkbox with a title and a line of explanation. */
function Toggle({
  checked,
  onChange,
  title,
  children,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  title: string;
  children: ReactNode;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-xl p-2.5 transition-colors hover:bg-papel">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--destaque)]"
      />
      <span>
        <span className="block text-sm font-semibold">{title}</span>
        <span className="block text-[13px] leading-snug text-argila-suave">{children}</span>
      </span>
    </label>
  );
}

/** A row that runs an action ("Apagar histórico", "Procurar atualizações"). */
function ActionRow({
  Icon,
  label,
  onClick,
  disabled = false,
  spin = false,
  trailing,
}: {
  Icon: LucideIcon;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  spin?: boolean;
  trailing?: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex w-full items-center gap-3 rounded-xl p-2.5 text-left text-sm font-semibold transition-colors hover:bg-papel disabled:cursor-default disabled:opacity-60"
    >
      <Icon
        size={16}
        strokeWidth={2}
        aria-hidden
        className={`text-argila-media ${spin ? "motion-safe:animate-spin" : ""}`}
      />
      <span className="flex-1">{label}</span>
      {trailing}
    </button>
  );
}

function Status({ children }: { children: string | null }) {
  if (children === null) return null;
  return (
    <p role="status" className="m-0 px-2.5 pt-0.5 text-[13px] leading-snug text-argila-suave">
      {children}
    </p>
  );
}

function ScanSettings() {
  const withAllocated = useScanStore((s) => s.withAllocated);
  const setWithAllocated = useScanStore((s) => s.setWithAllocated);
  return (
    <>
      <SectionTitle hint="Vale para o próximo escaneamento.">Escaneamento</SectionTitle>
      <Toggle checked={withAllocated} onChange={setWithAllocated} title="Medir tamanho em disco">
        Mostra o espaço que cada item ocupa de verdade (compressão, arquivos só na nuvem). Deixa o escaneamento mais
        lento.
      </Toggle>
    </>
  );
}

/** "O que cresceu": keep a snapshot of each scan, or not, and delete the ones kept. */
function HistorySettings() {
  const keepHistory = useScanStore((s) => s.keepHistory);
  const setKeepHistory = useScanStore((s) => s.setKeepHistory);
  const clearHistory = useScanStore((s) => s.clearHistory);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const clear = async () => {
    setBusy(true);
    try {
      await clearHistory();
      setStatus("Histórico apagado.");
    } catch (err) {
      setStatus(sentence(`Não deu para apagar o histórico: ${String(err)}`));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <SectionTitle hint="Para o Resumo mostrar o que cresceu desde a última limpeza.">Histórico</SectionTitle>
      <Toggle checked={keepHistory} onChange={setKeepHistory} title="Comparar com a última limpeza">
        Guarda neste computador o tamanho das pastas principais na primeira análise e depois de cada limpeza (só nomes
        e tamanhos, menos de 1 MB por disco). Nada sai do computador. Vale para o próximo escaneamento.
      </Toggle>
      <ActionRow Icon={Trash2} label="Apagar histórico" onClick={() => void clear()} disabled={busy} />
      <Status>{status}</Status>
    </>
  );
}

const THEME_OPTIONS: { value: ThemePreference; label: string; Icon: typeof Monitor }[] = [
  { value: "system", label: "Sistema", Icon: Monitor },
  { value: "light", label: "Claro", Icon: Sun },
  { value: "dark", label: "Escuro", Icon: Moon },
];

/** Three-way switch: follow Windows, light ("Terra") or dark ("Argila"). Remembered between runs. */
function ThemeSettings() {
  const preference = useThemeStore((s) => s.preference);
  const setPreference = useThemeStore((s) => s.setPreference);
  return (
    <>
      <SectionTitle>Aparência</SectionTitle>
      <h4 id="theme-label" className="mb-1.5 text-sm font-semibold">
        Tema
      </h4>
      <div role="radiogroup" aria-labelledby="theme-label" className="flex max-w-sm gap-1 rounded-xl bg-papel p-1">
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
    </>
  );
}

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

function useAppVersion(): string | null {
  const [version, setVersion] = useState<string | null>(null);
  useEffect(() => {
    getVersion()
      .then(setVersion)
      .catch(() => setVersion(null));
  }, []);
  return version;
}

function UpdateSettings() {
  const status = useUpdateStore((s) => s.status);
  const checkOnStart = useUpdateStore((s) => s.checkOnStart);
  const setCheckOnStart = useUpdateStore((s) => s.setCheckOnStart);
  const checkForUpdate = useUpdateStore((s) => s.checkForUpdate);
  const version = useAppVersion();
  const busy = status.kind === "checking" || status.kind === "installing";
  return (
    <>
      <SectionTitle>Atualizações</SectionTitle>
      <Toggle checked={checkOnStart} onChange={setCheckOnStart} title="Procurar atualizações ao abrir">
        Consulta o GitHub para saber se há versão nova. Nada sobre os seus arquivos é enviado. A instalação só
        acontece quando você pedir.
      </Toggle>
      <ActionRow
        Icon={RefreshCw}
        label="Procurar atualizações"
        onClick={() => void checkForUpdate(true)}
        disabled={busy}
        spin={status.kind === "checking"}
      />
      <Status>{updateLine(status, version)}</Status>
    </>
  );
}

function AboutSettings({ onShortcuts }: { onShortcuts: () => void }) {
  const version = useAppVersion();
  return (
    <>
      <SectionTitle hint={version !== null ? `Versão ${version}` : undefined}>DiSpace</SectionTitle>
      <p className="m-0 mb-3 px-2.5 text-[13px] leading-snug text-argila-suave">
        Mostra o que ocupa o seu disco, tudo no seu computador e sem internet. Código aberto, licença MIT.
      </p>
      <ActionRow
        Icon={Keyboard}
        label="Atalhos de teclado"
        onClick={onShortcuts}
        trailing={<kbd className="font-mono text-xs font-medium text-argila-suave">?</kbd>}
      />
      <ActionRow Icon={BookOpen} label="Documentação no site" onClick={() => void openUrl(DOCS_URL).catch(() => undefined)} />
    </>
  );
}
