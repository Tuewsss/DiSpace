import { useCallback, useEffect } from "react";
import { useShallow } from "zustand/react/shallow";
import { Browser } from "./components/browser/Browser";
import { driveLetter, scanLabel } from "./components/home/DriveSelector";
import { Home } from "./components/home/Home";
import { ScanActions, ScanProgress } from "./components/home/ScanProgress";
import { SettingsMenu } from "./components/dialogs/SettingsMenu";
import { ShortcutsDialog } from "./components/dialogs/ShortcutsDialog";
import { UpdateBanner } from "./components/app/UpdateBanner";
import { isBrowserShortcut, isTyping, overlayOpen } from "./lib/keys";
import { DrivePill, TopBar } from "./components/app/TopBar";
import { useLangStore, useT } from "./i18n";
import { setBackendLanguage } from "./lib/api";
import { formatBytesShort, formatCount, formatDuration } from "./lib/format";
import { useScanStore } from "./store/scanStore";
import { useUpdateStore } from "./store/updateStore";

/** Delay before the automatic update check, so it never competes with the app opening. */
const UPDATE_CHECK_DELAY_MS = 3000;

export default function App() {
  const t = useT();
  const { drives, loadDrives, scanRunning, scanPath, scanEvent, lastScanning, startScan, goHome, result, notice } =
    useScanStore(
      useShallow((s) => ({
        drives: s.drives,
        loadDrives: s.loadDrives,
        scanRunning: s.scanRunning,
        scanPath: s.scanPath,
        scanEvent: s.scanEvent,
        lastScanning: s.lastScanning,
        startScan: s.startScan,
        goHome: s.goHome,
        result: s.result,
        notice: s.notice,
      })),
    );
  const shortcutsOpen = useScanStore((s) => s.shortcutsOpen);
  const setShortcutsOpen = useScanStore((s) => s.setShortcutsOpen);
  const closeShortcuts = useCallback(() => setShortcutsOpen(false), [setShortcutsOpen]);

  useEffect(() => {
    void loadDrives();
  }, [loadDrives]);

  // The back end speaks the same language: its errors and recognized names ("Windows system").
  // On a switch it recognizes the open result again, and the screen loads it in the new language.
  const lang = useLangStore((s) => s.lang);
  useEffect(() => {
    setBackendLanguage(lang)
      .then((changed) => {
        if (changed) void useScanStore.getState().reload();
      })
      .catch(() => undefined);
  }, [lang]);

  // Look for a new version once, shortly after opening (unless turned off in the settings).
  useEffect(() => {
    const { checkOnStart, checkForUpdate } = useUpdateStore.getState();
    if (!checkOnStart) return;
    const timer = window.setTimeout(() => void checkForUpdate(false), UPDATE_CHECK_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, []);

  // Shortcuts of every screen; each screen handles its own keys (F5 included) on top of these.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isBrowserShortcut(e)) e.preventDefault();
      if (overlayOpen() || isTyping(e.target)) return;
      if (e.key === "?" || e.key === "F1") {
        e.preventDefault();
        setShortcutsOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setShortcutsOpen]);

  const screen = scanRunning ? "scanning" : result !== null ? "result" : "home";

  // "C: 476 GB" for a drive, the folder name for a folder scan.
  const drive = drives.find((d) => d.path === scanPath);
  const pill =
    scanPath === null
      ? null
      : drive !== undefined
        ? `${driveLetter(drive.path)} ${formatBytesShort(drive.totalBytes)}`
        : scanLabel(scanPath);

  return (
    <div className="flex h-full flex-col">
      {screen === "home" && <TopBar right={<SettingsMenu />} />}
      {screen === "scanning" && (
        <TopBar left={pill !== null && <DrivePill>{pill}</DrivePill>} right={<ScanActions />} />
      )}
      {screen === "result" && (
        <TopBar
          left={
            <>
              {pill !== null && (
                <DrivePill onClick={goHome} title={t.app.backHome}>
                  {pill}
                </DrivePill>
              )}
              {result !== null && (
                <span
                  className="rounded-full bg-selo-fundo px-3 py-1 text-[13px] font-semibold text-selo-texto"
                  title={t.app.itemsRead(formatCount(result.files), formatCount(result.dirs))}
                >
                  {t.app.doneIn(formatDuration(result.elapsedMs))}
                </span>
              )}
            </>
          }
          right={
            <>
              <button
                type="button"
                onClick={() => scanPath !== null && void startScan(scanPath)}
                disabled={scanPath === null}
                className="btn btn-primario rounded-xl px-4 py-2 text-sm"
              >
                {t.app.rescan}
              </button>
              <SettingsMenu />
            </>
          }
        />
      )}

      {/* Hidden while scanning: installing closes the app. */}
      {screen !== "scanning" && <UpdateBanner />}

      {screen === "home" && <Home />}
      {screen === "scanning" && scanPath !== null && (
        <ScanProgress label={scanLabel(scanPath)} event={scanEvent} lastScanning={lastScanning} />
      )}
      {screen === "result" && <Browser />}

      {screen !== "result" && (
        <footer className="flex h-9 shrink-0 items-center justify-center border-t border-areia-borda text-xs text-argila-suave">
          {screen === "home" ? t.app.hintHome : t.app.hintScanning}
        </footer>
      )}

      {shortcutsOpen && <ShortcutsDialog onClose={closeShortcuts} />}

      {notice !== null && (
        <div
          role="status"
          className="pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-dica-fundo px-4 py-2 text-sm text-creme-logo shadow-flutuante"
        >
          {notice}
        </div>
      )}
    </div>
  );
}
