import { useEffect } from "react";
import { Browser } from "./components/Browser";
import { driveLetter } from "./components/DriveSelector";
import { Home } from "./components/Home";
import { ProgressBar } from "./components/ProgressBar";
import { SettingsMenu } from "./components/SettingsMenu";
import { DrivePill, TopBar } from "./components/TopBar";
import { formatBytes } from "./lib/format";
import { useScanStore } from "./store/scanStore";

/** Footer hint of each screen. */
const HINT = {
  home: "Dica: rodar como administrador permite ler pastas protegidas do sistema.",
  scanning: "Atalhos e junctions do Windows são pulados para evitar loops.",
} as const;

export default function App() {
  const {
    drives,
    loadDrives,
    scanRunning,
    scanId,
    scanPath,
    scanStartedAt,
    scanEvent,
    lastScanning,
    startScan,
    cancelScan,
    goHome,
    result,
    notice,
  } = useScanStore();

  useEffect(() => {
    void loadDrives();
  }, [loadDrives]);

  const screen = scanRunning ? "scanning" : result !== null ? "result" : "home";

  // "C: 476 GB" for a drive, the folder name for a folder scan.
  const drive = drives.find((d) => d.path === scanPath);
  const pill =
    scanPath === null
      ? null
      : drive !== undefined
        ? `${driveLetter(drive.path)} ${formatBytes(drive.totalBytes)}`
        : (scanPath.split(/[\\/]/).filter(Boolean).pop() ?? scanPath);

  return (
    <div className="flex h-full flex-col">
      {screen === "home" && <TopBar right={<SettingsMenu />} />}
      {screen === "scanning" && (
        <TopBar
          left={pill !== null && <DrivePill>{pill}</DrivePill>}
          right={
            <button
              type="button"
              onClick={() => void cancelScan()}
              disabled={scanId === null}
              className="btn btn-aviso rounded-xl px-4 py-1.5 text-sm"
            >
              Cancelar
            </button>
          }
        />
      )}
      {screen === "result" && (
        <TopBar
          left={
            pill !== null && (
              <DrivePill onClick={goHome} title="Voltar ao início para escolher outro disco ou pasta">
                {pill}
              </DrivePill>
            )
          }
          right={
            <button
              type="button"
              onClick={() => scanPath !== null && void startScan(scanPath)}
              disabled={scanPath === null}
              className="btn btn-primario rounded-xl px-4 py-2 text-sm"
            >
              Escanear de novo
            </button>
          }
        />
      )}

      {screen === "home" && <Home />}
      {screen === "scanning" && scanPath !== null && (
        <main className="flex-1 overflow-auto p-5">
          <ProgressBar
            path={scanPath}
            running={scanRunning}
            startedAt={scanStartedAt}
            event={scanEvent}
            lastScanning={lastScanning}
          />
        </main>
      )}
      {screen === "result" && <Browser />}

      {screen !== "result" && (
        <footer className="flex h-9 shrink-0 items-center justify-center border-t border-areia-borda text-xs text-argila-suave">
          {HINT[screen]}
        </footer>
      )}

      {notice !== null && (
        <div
          role="status"
          className="pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-argila px-4 py-2 text-sm text-creme-logo shadow-flutuante"
        >
          {notice}
        </div>
      )}
    </div>
  );
}
