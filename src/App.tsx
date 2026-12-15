import { useEffect } from "react";
import { Browser } from "./components/Browser";
import { DriveSelector } from "./components/DriveSelector";
import { ProgressBar } from "./components/ProgressBar";
import { formatBytes } from "./lib/format";
import { useScanStore } from "./store/scanStore";

export default function App() {
  const {
    drives,
    drivesLoading,
    drivesError,
    selectedDrive,
    loadDrives,
    selectDrive,
    withAllocated,
    setWithAllocated,
    scanRunning,
    scanId,
    scanPath,
    scanStartedAt,
    scanEvent,
    lastScanning,
    startScan,
    cancelScan,
    result,
    notice,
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
          <label
            className={`flex items-center gap-1.5 text-sm text-slate-400 ${scanRunning ? "opacity-40" : ""}`}
            title="Mede o espaço real ocupado no disco (compressão, arquivos só na nuvem, clusters). Deixa a varredura mais lenta."
          >
            <input
              type="checkbox"
              checked={withAllocated}
              disabled={scanRunning}
              onChange={(e) => setWithAllocated(e.target.checked)}
              className="accent-sky-500"
            />
            Tamanho em disco
          </label>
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

      {notice !== null && (
        <div
          role="status"
          className="pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-md border border-slate-700 bg-slate-900 px-4 py-2 text-sm text-slate-200 shadow-lg"
        >
          {notice}
        </div>
      )}
    </div>
  );
}
