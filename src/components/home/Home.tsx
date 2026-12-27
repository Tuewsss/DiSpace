import { useCallback, useEffect } from "react";
import { FolderOpen, Search } from "lucide-react";
import { useT } from "../../i18n";
import { pickFolder } from "../../lib/api";
import { sentence } from "../../lib/format";
import { ctrl, isTyping, overlayOpen } from "../../lib/keys";
import { useScanStore } from "../../store/scanStore";
import { DriveSelector, driveLetter, scanLabel } from "./DriveSelector";
import { Snow } from "./Snow";
import { StateCard } from "../common/StateCard";

/** Start screen: pick a drive or a folder to scan. */
export function Home() {
  const t = useT();
  const drives = useScanStore((s) => s.drives);
  const drivesLoading = useScanStore((s) => s.drivesLoading);
  const drivesError = useScanStore((s) => s.drivesError);
  const selectedDrive = useScanStore((s) => s.selectedDrive);
  const selectDrive = useScanStore((s) => s.selectDrive);
  const loadDrives = useScanStore((s) => s.loadDrives);
  const startScan = useScanStore((s) => s.startScan);
  const lastEvent = useScanStore((s) => s.scanEvent);
  const notify = useScanStore((s) => s.notify);

  // A drive plugged in (or space freed elsewhere) shows up when the window gets focus back.
  useEffect(() => {
    const onFocus = () => void loadDrives();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [loadDrives]);

  const chooseFolder = useCallback(async () => {
    try {
      const folder = await pickFolder();
      if (folder !== null) void startScan(folder);
    } catch (err) {
      notify(sentence(t.home.folderPickerFailed(String(err))));
    }
  }, [notify, startScan, t]);

  // ← → change the drive; Enter scans it (or the focused card); Ctrl+O picks a folder.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (overlayOpen() || isTyping(e.target)) return;
      const { drives: list, selectedDrive: current } = useScanStore.getState();
      if (ctrl(e) && e.key.toLowerCase() === "o") {
        e.preventDefault();
        void chooseFolder();
      } else if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && list.length > 0 && !e.altKey) {
        e.preventDefault();
        const index = list.findIndex((d) => d.path === current);
        const step = e.key === "ArrowRight" ? 1 : -1;
        const next = index === -1 ? 0 : Math.min(list.length - 1, Math.max(0, index + step));
        selectDrive(list[next].path);
      } else if (e.key === "Enter") {
        // A focused button that is not a drive card keeps its own Enter.
        const card = e.target instanceof HTMLElement ? e.target.closest<HTMLElement>("[data-drive]") : null;
        if (card === null && e.target instanceof HTMLButtonElement) return;
        const path = card?.dataset.drive ?? current;
        if (path === null || path === undefined) return;
        e.preventDefault();
        void startScan(path);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [chooseFolder, selectDrive, startScan]);

  const scanPath = useScanStore((s) => s.scanPath);
  const failedOn = scanPath === null ? null : scanLabel(scanPath);

  return (
    <main className="flex flex-1 flex-col overflow-auto">
      {/* Grows with the content, so the snow scrolls along with the cards. */}
      <div className="relative isolate flex flex-[1_0_auto] flex-col items-center justify-center gap-9 px-10 py-10">
        <Snow />
        <div className="flex flex-col items-center gap-2.5 text-center">
          <h1 className="font-display text-[40px] font-extrabold leading-[1.05] tracking-[-0.03em]">{t.home.title}</h1>
          <p className="text-[17px] text-argila-media">{t.home.subtitle}</p>
        </div>

        {lastEvent?.phase === "cancelled" && (
          <p role="status" className="rounded-full bg-selo-fundo px-4 py-1.5 text-sm font-medium text-selo-texto">
            {t.home.cancelled}
          </p>
        )}
        {lastEvent?.phase === "error" && <StateCard title={t.home.scanFailed(failedOn)} detail={lastEvent.message} />}

        {drivesError !== null ? (
          <StateCard
            title={t.home.drivesFailed}
            detail={drivesError}
            action={
              <button type="button" onClick={() => void loadDrives()} className="btn btn-secundario px-4 py-2 text-sm">
                {t.common.retry}
              </button>
            }
          />
        ) : drives.length === 0 ? (
          <StateCard
            icon="drive"
            title={drivesLoading ? t.home.searchingDrives : t.home.noDrives}
            detail={drivesLoading ? null : t.home.noDrivesHint}
          />
        ) : (
          <DriveSelector
            drives={drives}
            selected={selectedDrive}
            onSelect={selectDrive}
            onScan={(path) => void startScan(path)}
          />
        )}

        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={() => selectedDrive !== null && void startScan(selectedDrive)}
            disabled={selectedDrive === null}
            className="btn btn-primario px-[30px] py-[15px] text-base"
          >
            <Search size={18} strokeWidth={2} aria-hidden />
            {t.home.scan(selectedDrive === null ? null : driveLetter(selectedDrive))}
          </button>
          <button type="button" onClick={() => void chooseFolder()} className="btn btn-secundario px-6 py-[13px] text-base">
            <FolderOpen size={18} strokeWidth={2} aria-hidden />
            {t.home.chooseFolder}
          </button>
        </div>
      </div>
    </main>
  );
}
