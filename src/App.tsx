import { useEffect } from "react";
import { DriveSelector } from "./components/DriveSelector";
import { ProgressBar } from "./components/ProgressBar";
import { useScanStore } from "./store/scanStore";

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
  } = useScanStore();

  useEffect(() => {
    void loadDrives();
  }, [loadDrives]);

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-4 border-b border-slate-800 px-5 py-3">
        <h1 className="text-lg font-semibold tracking-wide">DiSpace</h1>
        <span className="text-sm text-slate-500">Analisador de disco</span>
        <div className="ml-auto flex items-center gap-2">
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
    </div>
  );
}
