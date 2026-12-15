import { create } from "zustand";
import {
  cancelScan,
  getBreadcrumb,
  getChildren,
  getNode,
  getTreemap,
  listDrives,
  startScan,
  type Children,
  type Crumb,
  type DriveInfo,
  type NodeDetails,
  type NodeId,
  type NodeInfo,
  type ScanEvent,
  type ScanId,
  type TreemapNode,
} from "../lib/api";

export type ScanningEvent = Extract<ScanEvent, { phase: "scanning" }>;
export type DoneEvent = Extract<ScanEvent, { phase: "done" }>;

/** How many children the list asks for at first, and how many more "outros" adds. */
export const CHILD_PAGE = 200;

/** Treemap request: grandchildren included, blocks under 0,5% of their parent merged. */
export const TREEMAP_DEPTH = 2;
export const TREEMAP_MIN_FRACTION = 0.005;

/** A folder can be entered only if it has children; anything else is just selected. */
export function canEnter(node: Pick<NodeInfo, "kind" | "childCount">): boolean {
  return node.kind === "dir" && node.childCount > 0;
}

interface NavState {
  /** The finished scan being browsed; `null` until a scan ends with `done`. */
  result: DoneEvent | null;
  /** The folder on screen. */
  currentId: NodeId | null;
  /** Folders visited before the current one (a stack of IDs, never positions). */
  history: NodeId[];
  current: NodeDetails | null;
  children: Children | null;
  treemap: TreemapNode | null;
  breadcrumb: Crumb[];
  childLimit: number;
  selectedId: NodeId | null;
  navLoading: boolean;
  navError: string | null;

  /** Opens folder `id`, keeping the current one in the history; `selectId` is selected in it. */
  navigate: (id: NodeId, selectId?: NodeId | null) => Promise<void>;
  /** Returns to the previous folder of the history. */
  goBack: () => Promise<void>;
  /** Expands "outros": asks for more children of the current folder. */
  showMore: () => Promise<void>;
  select: (id: NodeId | null) => void;
}

interface ScanState extends NavState {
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
/** Incremented on every folder load, so a slow answer never overwrites a newer one. */
let navToken = 0;

const emptyNav = {
  result: null,
  currentId: null,
  history: [],
  current: null,
  children: null,
  treemap: null,
  breadcrumb: [],
  childLimit: CHILD_PAGE,
  selectedId: null,
  navLoading: false,
  navError: null,
} satisfies Omit<NavState, "navigate" | "goBack" | "showMore" | "select">;

export const useScanStore = create<ScanState>((set, get) => {
  /**
   * Loads folder `id` and shows it. `history` and `selectedId` are applied only once the
   * folder has loaded, so a failed load leaves the screen as it was. With keepTreemap
   * (same folder, more list items) the treemap on screen is reused.
   */
  async function load(
    id: NodeId,
    history: NodeId[],
    limit: number,
    selectedId: NodeId | null,
    keepTreemap = false,
  ): Promise<void> {
    const token = ++navToken;
    set({ navLoading: true, navError: null });
    try {
      const kept = keepTreemap ? get().treemap : null;
      const [current, children, breadcrumb, treemap] = await Promise.all([
        getNode(id),
        getChildren(id, limit),
        getBreadcrumb(id),
        kept ?? getTreemap(id, TREEMAP_DEPTH, TREEMAP_MIN_FRACTION),
      ]);
      if (token !== navToken) return;
      set({
        currentId: id,
        history,
        current,
        children,
        treemap,
        breadcrumb,
        childLimit: limit,
        selectedId,
        navLoading: false,
      });
    } catch (err) {
      if (token === navToken) set({ navLoading: false, navError: String(err) });
    }
  }

  return {
    ...emptyNav,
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
      navToken++; // drop any folder load of the previous scan
      set({
        ...emptyNav,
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
          ...(event.phase === "done" ? { result: event } : {}),
        });
        if (event.phase === "done") void load(event.rootId, [], CHILD_PAGE, null);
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

    navigate: async (id, selectId = null) => {
      const { currentId, history } = get();
      // Navigation is by ID: "entering" the folder already on screen is a no-op.
      if (currentId === null || id === currentId) return;
      await load(id, [...history, currentId], CHILD_PAGE, selectId);
    },

    goBack: async () => {
      const { currentId, history } = get();
      const previous = history[history.length - 1] as NodeId | undefined;
      if (previous === undefined) return;
      // Select the folder we came from, so the user sees where they were.
      await load(previous, history.slice(0, -1), CHILD_PAGE, currentId);
    },

    showMore: async () => {
      const { currentId, history, childLimit, selectedId } = get();
      if (currentId === null) return;
      await load(currentId, history, childLimit + CHILD_PAGE * 5, selectedId, true);
    },

    select: (id) => set({ selectedId: id }),
  };
});

