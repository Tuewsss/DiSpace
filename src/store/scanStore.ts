import { create } from "zustand";
import {
  aliveNodes,
  cancelDuplicates,
  cancelScan,
  cleanItems,
  findDuplicates,
  clearHistory,
  getBreadcrumb,
  getChildren,
  getNode,
  getTreemap,
  listDrives,
  moveToTrash,
  rescan,
  startScan,
  type Category,
  type Children,
  type CleanOutcome,
  type CleanProgress,
  type Crumb,
  type DriveInfo,
  type DuplicateEvent,
  type NodeDetails,
  type NodeId,
  type NodeInfo,
  type ScanEvent,
  type ScanId,
  type TrashOutcome,
  type TreemapNode,
} from "../lib/api";

export type ScanningEvent = Extract<ScanEvent, { phase: "scanning" }>;
type DoneEvent = Extract<ScanEvent, { phase: "done" }>;

/** How many children the list asks for at first, and how many more "outros" adds. */
const CHILD_PAGE = 200;

/** Treemap request: grandchildren included, blocks under 0,5% of their parent merged. */
const TREEMAP_DEPTH = 2;
const TREEMAP_MIN_FRACTION = 0.005;

/** A folder can be entered only if it has children; anything else is just selected. */
export function canEnter(node: Pick<NodeInfo, "kind" | "childCount">): boolean {
  return node.kind === "dir" && node.childCount > 0;
}

export type Tab = "summary" | "folders" | "files" | "known" | "clean";

/** What the "Arquivos" tab shows: the largest files, the space per type or the duplicates. */
export type FilesView = "largest" | "types" | "duplicates";

/** A search for duplicates; kept while the user switches tabs. */
export interface DuplicatesJob {
  folderId: NodeId;
  folderPath: string;
  searchId: ScanId | null;
  startedAt: number;
  /** Latest progress, or the end (`done`, `error`, `cancelled`). */
  event: DuplicateEvent | null;
}

/** What "Maiores arquivos" shows: every file or only the big and old ones, maybe of one category. */
export interface FilesFilter {
  old: boolean;
  category: Category | null;
}

/** What the "Jogos e apps" tab shows; launchers are listed with the apps. */
export type KnownFilter = "all" | "game" | "app" | "system" | "cache";

/** A rescan of one folder, shown as a banner while the result stays on screen. */
export interface RescanJob {
  nodeId: NodeId;
  name: string;
  scanId: ScanId | null;
  startedAt: number;
  event: ScanEvent | null;
}

interface NavState {
  /** The finished scan being browsed; `null` until a scan ends with `done`. */
  result: DoneEvent | null;
  /** The folder on screen. */
  currentId: NodeId | null;
  /** Folders visited before the current one (a stack of IDs, never positions). */
  history: NodeId[];
  /** Folders left with "voltar", most recent last, for "avançar"; any new navigation clears it. */
  future: NodeId[];
  current: NodeDetails | null;
  children: Children | null;
  treemap: TreemapNode | null;
  breadcrumb: Crumb[];
  childLimit: number;
  selectedId: NodeId | null;
  navLoading: boolean;
  navError: string | null;
  tab: Tab;
  /**
   * The tab left through one of its links (a "Resumo" card), so "voltar" returns to it.
   * `depth` is the length of `history` when it was left.
   */
  tabBack: { tab: Tab; depth: number } | null;
  knownFilter: KnownFilter;
  filesView: FilesView;
  filesFilter: FilesFilter;
  /** Bumped whenever the tree changes (trash, rescan), so the tabs load again. */
  treeVersion: number;
  rescanJob: RescanJob | null;
  duplicates: DuplicatesJob | null;
  /** The name search: `null` while closed; the side panel shows its results while open. */
  search: string | null;
}

interface ScanState extends NavState {
  drives: DriveInfo[];
  drivesLoading: boolean;
  drivesError: string | null;
  selectedDrive: string | null;
  loadDrives: () => Promise<void>;
  selectDrive: (path: string) => void;

  /** Measure the size on disk in the next scan (slower). */
  withAllocated: boolean;
  setWithAllocated: (value: boolean) => void;

  /** Keep a snapshot of each scan to show what grew (remembered between runs). */
  keepHistory: boolean;
  setKeepHistory: (value: boolean) => void;
  /** Deletes the snapshots; the comparison on screen goes away. Throws on failure. */
  clearHistory: () => Promise<void>;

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
  /** Leaves the result (or a failed scan) and shows the start screen again. */
  goHome: () => void;

  /** Opens folder `id`, keeping the current one in the history; `selectId` is selected in it. */
  navigate: (id: NodeId, selectId?: NodeId | null) => Promise<void>;
  /** Returns to the previous folder of the history (skipping folders that no longer exist). */
  goBack: () => Promise<void>;
  /** Goes again to the folder left with the last "voltar" (skipping folders that no longer exist). */
  goForward: () => Promise<void>;
  /** Expands "outros": asks for more children of the current folder. */
  showMore: () => Promise<void>;
  select: (id: NodeId | null) => void;
  setTab: (tab: Tab) => void;
  /** Opens `tab` from a link of the current tab, which "voltar" then returns to. */
  leaveTab: (tab: Tab) => void;
  setKnownFilter: (filter: KnownFilter) => void;
  setFilesView: (view: FilesView) => void;
  /** Opens the name search with `text` (`""` = open and empty) or closes it (`null`). */
  setSearch: (text: string | null) => void;
  setFilesFilter: (filter: FilesFilter) => void;

  /** Moves `id` to the Recycle Bin and refreshes the screen. Throws on failure. */
  trash: (id: NodeId) => Promise<TrashOutcome>;
  /** Empties recognized caches (contents to the Recycle Bin) and refreshes. Throws on failure. */
  clean: (ids: NodeId[], onProgress: (progress: CleanProgress) => void) => Promise<CleanOutcome>;
  /** Loads the screen again from the back end (e.g. recognized names in a new language). */
  reload: () => Promise<void>;
  startRescan: (id: NodeId, name: string) => Promise<void>;
  cancelRescan: () => Promise<void>;
  dismissRescan: () => void;

  /** Looks for duplicates below folder `id`, replacing any earlier search. */
  startDuplicates: (id: NodeId, path: string) => Promise<void>;
  cancelDuplicates: () => Promise<void>;
  /** Drops from the result the files no longer in the tree (deleted, rescanned). */
  pruneDuplicates: () => Promise<void>;
  /** Forgets the search (stopping it first). */
  clearDuplicates: () => void;

  /** A short message shown for a few seconds ("Caminho copiado"). */
  notice: string | null;
  notify: (message: string) => void;

  /** The keyboard shortcuts list is open. */
  shortcutsOpen: boolean;
  setShortcutsOpen: (open: boolean) => void;
}

const KEEP_HISTORY_KEY = "dispace.keepHistory";

function readKeepHistory(): boolean {
  try {
    return localStorage.getItem(KEEP_HISTORY_KEY) !== "false";
  } catch {
    return true;
  }
}

/** Incremented on every scan, so events from an older scan are ignored. */
let scanToken = 0;
/** Incremented on every folder load, so a slow answer never overwrites a newer one. */
let navToken = 0;
/** Incremented on every rescan, so events from an older one are ignored. */
let rescanToken = 0;
/** Incremented on every search for duplicates, so events from an older one are ignored. */
let duplicatesToken = 0;

/** Stops the running search for duplicates, if any, and ignores what it still sends. */
function dropDuplicates(job: DuplicatesJob | null) {
  duplicatesToken++;
  if (job?.searchId != null && (job.event === null || ["comparing", "checking"].includes(job.event.phase))) {
    void cancelDuplicates(job.searchId);
  }
}
let noticeTimer: number | undefined;

const emptyNav = {
  result: null,
  currentId: null,
  history: [],
  future: [],
  current: null,
  children: null,
  treemap: null,
  breadcrumb: [],
  childLimit: CHILD_PAGE,
  selectedId: null,
  navLoading: false,
  navError: null,
  // A new scan opens on the summary.
  tab: "summary",
  tabBack: null,
  knownFilter: "all",
  filesView: "largest",
  filesFilter: { old: false, category: null },
  treeVersion: 0,
  rescanJob: null,
  duplicates: null,
  search: null,
} satisfies NavState;

export const useScanStore = create<ScanState>((set, get) => {
  /**
   * Loads folder `id` and shows it. `history`, `future` (when given) and `selectedId` are
   * applied only once the folder has loaded, so a failed load leaves the screen as it was. With `keepTreemap`
   * (same folder, more list items) the treemap on screen is reused.
   * Resolves to `false` when the folder could not be loaded.
   */
  async function load(
    id: NodeId,
    history: NodeId[],
    limit: number,
    selectedId: NodeId | null,
    keepTreemap = false,
    future?: NodeId[],
  ): Promise<boolean> {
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
      if (token !== navToken) return true;
      set({
        currentId: id,
        history,
        ...(future !== undefined ? { future } : {}),
        current,
        children,
        treemap,
        breadcrumb,
        childLimit: limit,
        selectedId,
        navLoading: false,
      });
      return true;
    } catch (err) {
      if (token === navToken) set({ navLoading: false, navError: String(err) });
      return false;
    }
  }

  /**
   * Shows the current folder again after the tree changed. If it no longer exists (it was
   * inside a rescanned folder), falls back to the nearest folder above it that does.
   */
  async function refresh(selectedId: NodeId | null): Promise<void> {
    const { currentId, history, childLimit, breadcrumb } = get();
    if (currentId === null) return;
    set((s) => ({ treeVersion: s.treeVersion + 1 }));
    if (await load(currentId, history, childLimit, selectedId)) return;
    const ancestors = breadcrumb.map((c) => c.id).filter((id) => id !== currentId).reverse();
    for (const id of ancestors) {
      if (await load(id, history, CHILD_PAGE, null)) return;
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

    withAllocated: false,
    setWithAllocated: (value) => set({ withAllocated: value }),

    keepHistory: readKeepHistory(),
    setKeepHistory: (value) => {
      try {
        localStorage.setItem(KEEP_HISTORY_KEY, String(value));
      } catch {
        // Not remembered, but still applies to this run.
      }
      set({ keepHistory: value });
    },
    clearHistory: async () => {
      await clearHistory();
      set((s) => ({ treeVersion: s.treeVersion + 1 }));
    },

    scanRunning: false,
    scanId: null,
    scanPath: null,
    scanStartedAt: null,
    scanEvent: null,
    lastScanning: null,

    startScan: async (path) => {
      const token = ++scanToken;
      navToken++; // drop any folder load of the previous scan
      rescanToken++; // and any rescan of the previous tree
      dropDuplicates(get().duplicates);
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
        const scanId = await startScan(path, get().withAllocated, get().keepHistory, onEvent);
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

    goHome: () => {
      if (get().scanRunning) return;
      navToken++;
      rescanToken++;
      dropDuplicates(get().duplicates);
      set({ ...emptyNav, scanPath: null, scanStartedAt: null, scanEvent: null, lastScanning: null });
      void get().loadDrives(); // free space may have changed
    },

    navigate: async (id, selectId = null) => {
      const { currentId, history } = get();
      // Navigation is by ID: "entering" the folder already on screen is a no-op.
      if (currentId === null || id === currentId) return;
      await load(id, [...history, currentId], CHILD_PAGE, selectId, false, []);
    },

    goBack: async () => {
      const { currentId, future, tabBack } = get();
      if (currentId === null) return;
      const history = [...get().history];
      // Back to the tab that was left (a "Resumo" card), undoing the folder it opened, if any.
      if (tabBack !== null && history.length <= tabBack.depth + 1) {
        set({ tab: tabBack.tab, tabBack: null });
        if (history.length <= tabBack.depth) return;
      }
      // Folders removed by a trash or rescan fail to load: skip them.
      while (history.length > 0) {
        const previous = history.pop() as NodeId;
        // Select the folder we came from, so the user sees where they were.
        if (await load(previous, [...history], CHILD_PAGE, currentId, false, [...future, currentId])) return;
      }
    },

    goForward: async () => {
      const { currentId, history } = get();
      if (currentId === null) return;
      const future = [...get().future];
      while (future.length > 0) {
        const next = future.pop() as NodeId;
        if (await load(next, [...history, currentId], CHILD_PAGE, null, false, [...future])) return;
      }
    },

    showMore: async () => {
      const { currentId, history, childLimit, selectedId } = get();
      if (currentId === null) return;
      await load(currentId, history, childLimit + CHILD_PAGE * 5, selectedId, true);
    },

    select: (id) => set({ selectedId: id }),
    // Picking a tab closes the search, whose results take the tab's place.
    setTab: (tab) => set({ tab, tabBack: null, search: null }),
    leaveTab: (tab) => set((s) => ({ tab, tabBack: { tab: s.tab, depth: s.history.length } })),
    setKnownFilter: (knownFilter) => set({ knownFilter }),
    setFilesView: (filesView) => set({ filesView }),
    setSearch: (search) => set({ search }),
    setFilesFilter: (filesFilter) => set({ filesFilter }),

    reload: () => refresh(get().selectedId),

    clean: async (ids, onProgress) => {
      const outcome = await cleanItems(ids, onProgress);
      await refresh(get().selectedId);
      return outcome;
    },

    trash: async (id) => {
      const outcome = await moveToTrash(id);
      await refresh(null);
      return outcome;
    },

    startRescan: async (id, name) => {
      const token = ++rescanToken;
      set({ rescanJob: { nodeId: id, name, scanId: null, startedAt: Date.now(), event: null } });
      const update = (patch: Partial<RescanJob>) => {
        if (token !== rescanToken) return;
        set((s) => (s.rescanJob === null ? {} : { rescanJob: { ...s.rescanJob, ...patch } }));
      };
      const onEvent = (event: ScanEvent) => {
        update({ event });
        if (token === rescanToken && event.phase === "done") void refresh(get().selectedId);
      };
      try {
        update({ scanId: await rescan(id, onEvent) });
      } catch (err) {
        update({ event: { phase: "error", message: String(err) } });
      }
    },

    cancelRescan: async () => {
      const scanId = get().rescanJob?.scanId;
      if (scanId !== undefined && scanId !== null) await cancelScan(scanId);
    },

    dismissRescan: () => {
      rescanToken++;
      set({ rescanJob: null });
    },

    startDuplicates: async (id, path) => {
      dropDuplicates(get().duplicates);
      const token = duplicatesToken;
      set({ duplicates: { folderId: id, folderPath: path, searchId: null, startedAt: Date.now(), event: null } });
      const update = (patch: Partial<DuplicatesJob>) => {
        if (token !== duplicatesToken) return;
        set((s) => (s.duplicates === null ? {} : { duplicates: { ...s.duplicates, ...patch } }));
      };
      try {
        update({ searchId: await findDuplicates(id, (event) => update({ event })) });
      } catch (err) {
        update({ event: { phase: "error", message: String(err) } });
      }
    },

    cancelDuplicates: async () => {
      const searchId = get().duplicates?.searchId;
      if (searchId !== undefined && searchId !== null) await cancelDuplicates(searchId);
    },

    pruneDuplicates: async () => {
      const job = get().duplicates;
      if (job?.event?.phase !== "done") return;
      const token = duplicatesToken;
      const ids = job.event.groups.flatMap((g) => g.files.map((f) => f.node.id));
      const alive = new Set(await aliveNodes(ids));
      if (token !== duplicatesToken || alive.size === ids.length) return;
      const groups = job.event.groups
        .map((g) => ({ ...g, files: g.files.filter((f) => alive.has(f.node.id)) }))
        .filter((g) => g.files.length > 1);
      const wasted = (list: typeof groups) => list.reduce((sum, g) => sum + g.size * (g.files.length - 1), 0);
      // Groups past the ones on screen are not known here: lower the totals by what changed.
      const freed = wasted(job.event.groups) - wasted(groups);
      const event: DuplicateEvent = {
        phase: "done",
        groups,
        wasted: Math.max(0, job.event.wasted - freed),
        groupCount: Math.max(groups.length, job.event.groupCount - (job.event.groups.length - groups.length)),
      };
      set((s) => (s.duplicates === null ? {} : { duplicates: { ...s.duplicates, event } }));
    },

    clearDuplicates: () => {
      dropDuplicates(get().duplicates);
      set({ duplicates: null });
    },

    notice: null,
    notify: (message) => {
      window.clearTimeout(noticeTimer);
      set({ notice: message });
      noticeTimer = window.setTimeout(() => set({ notice: null }), 2500);
    },

    shortcutsOpen: false,
    setShortcutsOpen: (open) => set({ shortcutsOpen: open }),
  };
});
