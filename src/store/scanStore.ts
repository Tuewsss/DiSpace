import { create } from "zustand";
import {
  cancelScan,
  listDrives,
  startScan,
  type DriveInfo,
  type ScanEvent,
  type ScanId,
} from "../lib/api";

export type ScanningEvent = Extract<ScanEvent, { phase: "scanning" }>;

interface ScanState {
  drives: DriveInfo[];
  drivesLoading: boolean;
  drivesError: string | null;
  selectedDrive: string | null;
  loadDrives: () => Promise<void>;
  selectDrive: (path: string) => void;

  /** True from `startScan` until a `done`, `error` or `cancelled` event. */
  scanRunning: boolean;
  scanId: ScanId | null;
  scanPath: string | null;
  /** `Date.now()` when the scan started, for the elapsed-time counter. */
  scanStartedAt: number | null;
  /** The latest event of the current scan. */
  scanEvent: ScanEvent | null;
  /** The latest `scanning` event, kept so the counters stay visible while finalizing. */
  lastScanning: ScanningEvent | null;
  startScan: (path: string) => Promise<void>;
  cancelScan: () => Promise<void>;
}

/** Incremented on every scan, so events from an older scan are ignored. */
let scanToken = 0;

export const useScanStore = create<ScanState>((set, get) => ({
  drives: [],
  drivesLoading: false,
  drivesError: null,
  selectedDrive: null,

  loadDrives: async () => {
    set({ drivesLoading: true, drivesError: null });
    try {
      const drives = await listDrives();
      const current = get().selectedDrive;
      const keep = current !== null && drives.some((d) => d.path === current);
      set({
        drives,
        drivesLoading: false,
        selectedDrive: keep ? current : (drives[0]?.path ?? null),
      });
    } catch (err) {
      set({ drivesLoading: false, drivesError: String(err) });
    }
  },

  selectDrive: (path) => set({ selectedDrive: path }),

  scanRunning: false,
  scanId: null,
  scanPath: null,
  scanStartedAt: null,
  scanEvent: null,
  lastScanning: null,

  startScan: async (path) => {
    const token = ++scanToken;
    set({
      scanRunning: true,
      scanId: null,
      scanPath: path,
      scanStartedAt: Date.now(),
      scanEvent: null,
      lastScanning: null,
    });

    const onEvent = (event: ScanEvent) => {
      if (token !== scanToken) return;
      const finished =
        event.phase === "done" || event.phase === "error" || event.phase === "cancelled";
      set({
        scanEvent: event,
        ...(event.phase === "scanning" ? { lastScanning: event } : {}),
        ...(finished ? { scanRunning: false } : {}),
      });
    };

    try {
      const scanId = await startScan(path, onEvent);
      if (token === scanToken) set({ scanId });
    } catch (err) {
      if (token === scanToken) {
        set({ scanRunning: false, scanEvent: { phase: "error", message: String(err) } });
      }
    }
  },

  cancelScan: async () => {
    const { scanId } = get();
    if (scanId !== null) await cancelScan(scanId);
  },
}));
