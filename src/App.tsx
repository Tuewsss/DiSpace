import { useEffect } from "react";
import { Breadcrumb } from "./components/Breadcrumb";
import { DriveSelector } from "./components/DriveSelector";
import { FileList } from "./components/FileList";
import { ProgressBar } from "./components/ProgressBar";
import { Treemap } from "./components/Treemap";
import type { NodeInfo, TreemapNode } from "./lib/api";
import { CATEGORIES, CATEGORY_COLOR, CATEGORY_LABEL, MERGED_COLOR } from "./lib/colors";
import { formatBytes, formatCount, formatDuration, joinPath } from "./lib/format";
import { canEnter, useScanStore } from "./store/scanStore";

export default function App() {
  const {
    drives,
    drivesLoading,
    drivesError,
    selectedDrive,
    loadDrives,
    selectDrive,
    scanRunning,
    scanId,
    scanPath,
    scanStartedAt,
    scanEvent,
    lastScanning,
    startScan,
    cancelScan,
    result,
  } = useScanStore();

  useEffect(() => {
    void loadDrives();
  }, [loadDrives]);

  const browsing = result !== null && !scanRunning;

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-4 border-b border-slate-800 px-5 py-3">
        <h1 className="text-lg font-semibold tracking-wide">DiSpace</h1>
        <span className="text-sm text-slate-500">Analisador de disco</span>
        <div className="ml-auto flex items-center gap-2">
          {browsing && drives.length > 0 && (
            <select
              value={selectedDrive ?? ""}
              onChange={(e) => selectDrive(e.target.value)}
              title="Unidade a escanear"
              className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-sm"
            >
              {drives.map((d) => (
                <option key={d.path} value={d.path}>
                  {d.path.replace(/\\$/, "")} {d.label} — {formatBytes(d.totalBytes)}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => void loadDrives()}
            disabled={scanRunning}
            className="rounded border border-slate-700 px-3 py-1 text-sm hover:bg-slate-800 disabled:opacity-40"
          >
            Atualizar
          </button>
          {scanRunning ? (
            <button
              type="button"
              onClick={() => void cancelScan()}
              disabled={scanId === null}
              className="rounded border border-rose-700 px-3 py-1 text-sm text-rose-300 hover:bg-rose-950/60 disabled:opacity-40"
            >
              ✕ Cancelar
            </button>
          ) : (
            <button
              type="button"
              onClick={() => selectedDrive !== null && void startScan(selectedDrive)}
              disabled={selectedDrive === null}
              className="rounded bg-sky-600 px-3 py-1 text-sm font-medium text-white hover:bg-sky-500 disabled:opacity-40"
            >
              Escanear {selectedDrive?.replace(/\\$/, "") ?? ""}
            </button>
          )}
        </div>
      </header>

      {browsing ? (
        <Browser />
      ) : (
        <main className="flex-1 space-y-6 overflow-auto p-5">
          {scanPath !== null && (
            <ProgressBar
              path={scanPath}
              running={scanRunning}
              startedAt={scanStartedAt}
              event={scanEvent}
              lastScanning={lastScanning}
            />
          )}

          <section>
            <h2 className="mb-4 text-sm font-medium uppercase tracking-wider text-slate-400">
              Unidades
            </h2>
            {drivesError !== null ? (
              <p className="rounded border border-rose-800 bg-rose-950/40 p-3 text-sm text-rose-300">
                Não foi possível listar as unidades: {drivesError}
              </p>
            ) : drivesLoading && drives.length === 0 ? (
              <p className="text-sm text-slate-500">Carregando unidades…</p>
            ) : drives.length === 0 ? (
              <p className="text-sm text-slate-500">Nenhuma unidade encontrada.</p>
            ) : (
              <DriveSelector
                drives={drives}
                selected={selectedDrive}
                onSelect={(path) => !scanRunning && selectDrive(path)}
              />
            )}
          </section>
        </main>
      )}
    </div>
  );
}

/** Category colors of the treemap, so color is never the only cue. */
function Legend() {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
      {CATEGORIES.map((category) => (
        <li key={category} className="flex items-center gap-1.5">
          <span
            className="inline-block h-2.5 w-2.5 rounded-sm"
            style={{ background: CATEGORY_COLOR[category] }}
          />
          {CATEGORY_LABEL[category]}
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: MERGED_COLOR }} />
        Itens pequenos agrupados
      </li>
    </ul>
  );
}

/** True when a key press is meant for a form field, not for the list. */
function typingInField(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLSelectElement ||
    target instanceof HTMLTextAreaElement
  );
}

/** The result of a finished scan: breadcrumb, folder header, list and status bar. */
function Browser() {
  const {
    result,
    current,
    children,
    treemap,
    breadcrumb,
    history,
    selectedId,
    navLoading,
    navError,
    navigate,
    goBack,
    showMore,
    select,
  } = useScanStore();

  const enter = (node: NodeInfo) => {
    if (canEnter(node)) void navigate(node.id);
    else select(node.id); // files and empty or skipped folders are only selected
  };

  // A click on the treemap opens the first-level block it falls in, selecting the
  // grandchild that was clicked; "outros" expands the list; anything else is selected.
  const activate = (block: TreemapNode, top: TreemapNode) => {
    if (top.id === null) void showMore();
    else if (canEnter(top)) void navigate(top.id, block === top ? null : block.id);
    else select(top.id);
  };

  // Backspace / Alt+← go back; ↑ ↓ move the selection; Enter opens it.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (typingInField(e.target)) return;
      const { children, selectedId } = useScanStore.getState();
      const items = children?.items ?? [];
      if (e.key === "Backspace" || (e.altKey && e.key === "ArrowLeft")) {
        e.preventDefault();
        void useScanStore.getState().goBack();
      } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        if (items.length === 0) return;
        const index = items.findIndex((n) => n.id === selectedId);
        const next =
          index === -1
            ? 0
            : Math.min(items.length - 1, Math.max(0, index + (e.key === "ArrowDown" ? 1 : -1)));
        useScanStore.getState().select(items[next].id);
      } else if (e.key === "Enter") {
        const node = items.find((n) => n.id === selectedId);
        if (node !== undefined && canEnter(node)) {
          e.preventDefault();
          void useScanStore.getState().navigate(node.id);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (current === null || children === null) {
    return (
      <main className="flex-1 p-5 text-sm">
        {navError !== null ? (
          <p className="rounded border border-rose-800 bg-rose-950/40 p-3 text-rose-300">
            Não foi possível abrir o resultado: {navError}
          </p>
        ) : (
          <p className="text-slate-500">Abrindo o resultado…</p>
        )}
      </main>
    );
  }

  const folder = current.node;
  const selected = children.items.find((n) => n.id === selectedId) ?? null;

  return (
    <main className="flex min-h-0 flex-1 flex-col gap-3 p-5">
      <Breadcrumb
        crumbs={breadcrumb}
        canGoBack={history.length > 0}
        onNavigate={(id) => void navigate(id)}
        onBack={() => void goBack()}
      />

      <div className="flex items-baseline justify-between gap-4">
        <h2 className="truncate text-sm text-slate-400" title={current.path}>
          {current.path}
        </h2>
        <span className="shrink-0 text-sm tabular-nums text-slate-300">
          {formatBytes(folder.size)} · {formatCount(folder.fileCount)} arquivos
          {navLoading && <span className="ml-2 text-slate-500">carregando…</span>}
        </span>
      </div>

      {navError !== null && (
        <p className="rounded border border-rose-800 bg-rose-950/40 p-2 text-sm text-rose-300">
          {navError}
        </p>
      )}

      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_minmax(22rem,38%)] gap-3">
        <div className="flex min-h-0 flex-col gap-2">
          <div className="min-h-0 flex-1">
            {treemap !== null && (
              <Treemap
                data={treemap}
                basePath={current.path}
                selectedId={selectedId}
                onActivate={activate}
              />
            )}
          </div>
          <Legend />
        </div>
        <FileList
          page={children}
          parentSize={folder.size}
          selectedId={selectedId}
          onSelect={select}
          onEnter={enter}
          onShowMore={() => void showMore()}
        />
      </div>

      <footer className="flex items-center gap-4 text-xs text-slate-500">
        <span className="min-w-0 flex-1 truncate">
          {selected !== null
            ? `${joinPath(current.path, selected.name)} — ${formatBytes(selected.size)}`
            : "Duplo clique ou Enter abre a pasta; Backspace volta."}
        </span>
        {result !== null && (
          <span className="shrink-0 tabular-nums">
            {formatCount(result.files)} arquivos · {formatCount(result.dirs)} pastas · escaneado em{" "}
            {formatDuration(result.elapsedMs)}
          </span>
        )}
        {result !== null && result.skipped > 0 && (
          <span
            className="shrink-0 text-amber-400"
            title="Pastas sem acesso, atalhos de pasta (junctions/links) e erros de leitura"
          >
            ⚠ {formatCount(result.skipped)} ignorados
          </span>
        )}
      </footer>
    </main>
  );
}
