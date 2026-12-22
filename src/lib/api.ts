// Typed wrappers around Tauri `invoke`. Types mirror the Rust structs (serde camelCase).
import { Channel, invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { t } from "../i18n";

export type DriveKind =
  | "fixed"
  | "removable"
  | "network"
  | "optical"
  | "ramDisk"
  | "unknown";

/** Mirrors `platform::DriveInfo`. */
export interface DriveInfo {
  path: string;
  label: string;
  fileSystem: string;
  kind: DriveKind;
  media: DriveMedia;
  isSystem: boolean;
  totalBytes: number;
  freeBytes: number;
}

/** Mirrors `platform::DriveMedia`. */
export type DriveMedia = "ssd" | "hdd" | "unknown";

export function listDrives(): Promise<DriveInfo[]> {
  return invoke<DriveInfo[]>("list_drives");
}

/** Opens the system folder picker; `null` when the user closes it. */
export async function pickFolder(): Promise<string | null> {
  const picked = await open({ directory: true, multiple: false, title: t().home.pickFolderTitle });
  return typeof picked === "string" ? picked : null;
}

export type ScanId = number;
export type NodeId = number;

/** Mirrors `scanner::ScanEvent`. */
export type ScanEvent =
  | {
      phase: "scanning";
      bytesSeen: number;
      /** Used bytes of the volume for a drive root; `null` for a folder (indeterminate). */
      bytesTotal: number | null;
      files: number;
      dirs: number;
      skipped: number;
      currentPath: string;
    }
  | { phase: "finalizing"; done: number; total: number }
  | {
      phase: "done";
      rootId: NodeId;
      elapsedMs: number;
      totalBytes: number;
      files: number;
      dirs: number;
      skipped: number;
    }
  | { phase: "error"; message: string }
  | { phase: "cancelled" };

function eventChannel(onEvent: (event: ScanEvent) => void): Channel<ScanEvent> {
  const channel = new Channel<ScanEvent>();
  channel.onmessage = onEvent;
  return channel;
}

/**
 * Starts a scan; events arrive in `onEvent` until `done`, `error` or `cancelled`.
 * With `withAllocated` the size on disk is measured too (slower).
 */
export function startScan(
  path: string,
  withAllocated: boolean,
  keepHistory: boolean,
  onEvent: (event: ScanEvent) => void,
): Promise<ScanId> {
  return invoke<ScanId>("start_scan", { path, withAllocated, keepHistory, onEvent: eventChannel(onEvent) });
}

/** Scans folder `id` again and updates the tree; `done` carries `rootId = id`. */
export function rescan(id: NodeId, onEvent: (event: ScanEvent) => void): Promise<ScanId> {
  return invoke<ScanId>("rescan", { id, onEvent: eventChannel(onEvent) });
}

export function cancelScan(scanId: ScanId): Promise<void> {
  return invoke<void>("cancel_scan", { scanId });
}

/** Mirrors `duplicates::DuplicateGroup`: files with the same content, oldest first. */
export interface DuplicateGroup {
  /** Size of each copy. */
  size: number;
  files: FileEntry[];
}

/** Mirrors `duplicates::DuplicateEvent`. */
export type DuplicateEvent =
  | { phase: "comparing"; done: number; total: number }
  | { phase: "checking"; doneBytes: number; totalBytes: number }
  | { phase: "done"; groups: DuplicateGroup[]; wasted: number; groupCount: number }
  | { phase: "error"; message: string }
  | { phase: "cancelled" };

/** Looks for files with the same content below folder `id` (1 MB or more, not of programs). */
export function findDuplicates(id: NodeId, onEvent: (event: DuplicateEvent) => void): Promise<ScanId> {
  const channel = new Channel<DuplicateEvent>();
  channel.onmessage = onEvent;
  return invoke<ScanId>("find_duplicates", { id, onEvent: channel });
}

export function cancelDuplicates(searchId: ScanId): Promise<void> {
  return invoke<void>("cancel_duplicates", { searchId });
}

/** Mirrors `search::SearchHits`. */
export interface SearchHits {
  /** The largest matches first. */
  items: FileEntry[];
  /** Every match, also those not sent. */
  total: number;
}

/** Files and folders anywhere in the scan whose name contains `query` (any case). */
export function searchNames(query: string, limit: number): Promise<SearchHits> {
  return invoke<SearchHits>("search_names", { query, limit });
}

/** The ids of `ids` still in the tree. */
export function aliveNodes(ids: NodeId[]): Promise<NodeId[]> {
  return invoke<NodeId[]>("alive_nodes", { ids });
}

/** Mirrors `tree::SkipReason`. */
export type SkipReason = "accessDenied" | "reparsePoint" | "error";

/** Mirrors `tree::EntryKind`. */
export type EntryKind = "file" | "dir" | "skipped";

/** Mirrors `category::Category`. */
export type Category =
  | "video"
  | "image"
  | "document"
  | "appData"
  | "system"
  | "archive"
  | "other";

/** Mirrors `recognize::KnownKind`. */
export type KnownKind = "game" | "app" | "launcher" | "system" | "cache";

/** Mirrors `recognize::Source`: a game store, the installed programs or a fixed rule. */
export type KnownSource =
  | "steam"
  | "epic"
  | "gog"
  | "ubisoft"
  | "ea"
  | "riot"
  | "battleNet"
  | "xbox"
  | "roblox"
  | "registry"
  | "rule";

/** Mirrors `recognize::Safety`: whether the item can go to the Recycle Bin. */
export type Safety = "safe" | "caution" | "keep";

/** Mirrors `recognize::Uninstall`. */
export type Uninstall = { kind: "steamUri"; appId: number } | { kind: "command"; command: string };

/** Mirrors `recognize::KnownBadge`: what a row or block shows of a recognized item. */
export interface KnownBadge {
  name: string;
  kind: KnownKind;
  source: KnownSource;
  /** Key for `getIcon`; null when no program icon was found. */
  icon: string | null;
  /** Has a known uninstaller ("Desinstalar"). */
  canUninstall: boolean;
}

/** Mirrors `recognize::KnownEntry`: one line of the "Jogos e apps" tab. */
export interface KnownEntry {
  nodeId: NodeId;
  name: string;
  kind: KnownKind;
  source: KnownSource;
  publisher: string | null;
  safety: Safety;
  /** Why, in a short sentence. */
  note: string | null;
  uninstall: Uninstall | null;
  /** Unix seconds, when the source knows it (Steam's last played). */
  lastUsed: number | null;
  /** Key for `getIcon`; null when no program icon was found. */
  icon: string | null;
  size: number;
  path: string;
}

/** The recognized games, apps, parts of Windows and caches, largest first. */
export function getKnownItems(kind: KnownKind | null = null): Promise<KnownEntry[]> {
  return invoke<KnownEntry[]>("get_known_items", { kind });
}

/** Mirrors `summary::SummaryItem`: one line of a "Resumo" card. */
export interface SummaryItem {
  nodeId: NodeId;
  name: string;
  /** The bytes it adds to its group (without the recognized items inside it). */
  size: number;
  known: KnownBadge | null;
}

/** Mirrors `summary::SummaryGroup`: one "Resumo" card. */
export interface SummaryGroup {
  bytes: number;
  /** Recognized items in the group (folders, for the user's files). */
  count: number;
  /** The largest ones (at most 3). */
  top: SummaryItem[];
}

/** Mirrors `summary::Summary`: the whole scan split in groups that add up to `total`. */
export interface Summary {
  total: number;
  games: SummaryGroup;
  /** Apps and launchers. */
  apps: SummaryGroup;
  system: SummaryGroup;
  /** Caches safe to clean (what the "Limpar" tab checks by itself). */
  freeable: SummaryGroup;
  /** Caches that can be cleaned with care. */
  caution: SummaryGroup;
  /** The profile folder without AppData, minus what was recognized in it. */
  personal: SummaryGroup;
  other: number;
  /** The profile folder, when it is inside the scan. */
  homeId: NodeId | null;
  /** Bytes of hard links that would have counted twice (not part of `total`). */
  hardlinks: number;
}

/** The whole scan split into games, apps, Windows, caches, the user's files and the rest. */
export function getSummary(): Promise<Summary> {
  return invoke<Summary>("get_summary");
}

/** Mirrors `snapshot::Change`: one folder that grew or shrank since the previous scan. */
export interface Change {
  /** null when the folder is gone. */
  nodeId: NodeId | null;
  /** The recognized name, else the folder name. */
  name: string;
  /** Relative to the scanned root. */
  path: string;
  before: number;
  now: number;
  known: KnownBadge | null;
}

/** Mirrors `snapshot::Reason`: what the snapshot compared with was taken after. */
export type SnapshotReason = "firstScan" | "cleanup";

/** Mirrors `snapshot::Growth`. */
export interface Growth {
  /** Unix seconds of the snapshot compared with. */
  previousAt: number;
  since: SnapshotReason;
  before: number;
  now: number;
  /** Largest changes first. */
  changes: Change[];
}

/** What changed since the previous scan of the same place; null when there is nothing to compare. */
export function getGrowth(): Promise<Growth | null> {
  return invoke<Growth | null>("get_growth");
}

/** Deletes the snapshots kept for "O que cresceu". */
export function clearHistory(): Promise<void> {
  return invoke<void>("clear_history");
}

/** The icon behind a `KnownBadge.icon` key as PNG bytes; empty when the program has none. */
export function getIcon(key: string, size: number): Promise<ArrayBuffer> {
  return invoke<ArrayBuffer>("get_icon", { key, size });
}

/** Mirrors `tree::NodeInfo`. */
export interface NodeInfo {
  id: NodeId;
  parent: NodeId | null;
  name: string;
  kind: EntryKind;
  skipReason: SkipReason | null;
  size: number;
  /** Size on disk; `null` when the scan did not measure it. */
  allocated: number | null;
  fileCount: number;
  /** Direct children; a folder can only be entered when this is not 0. */
  childCount: number;
  /** Unix timestamp in seconds. */
  modified: number | null;
  /** By extension for files; the category holding most bytes for folders. */
  category: Category;
  /** Set when the entry was recognized (a game, an app, part of Windows...). */
  known: KnownBadge | null;
  /** For a hard link whose data already counts elsewhere: the file's real size. */
  hardlink: number | null;
}

/**
 * Mirrors `tree::TreemapNode`. Children below the cut come merged into one block with
 * `id: null` ("outros"), so the sizes of `children` add up to `size`.
 */
export interface TreemapNode {
  id: NodeId | null;
  name: string;
  kind: EntryKind;
  category: Category;
  size: number;
  fileCount: number;
  /** Direct children in the tree (not only the ones sent here). */
  childCount: number;
  /** For an "outros" block: how many items it merges. */
  mergedCount: number;
  /** Set when the entry was recognized; always `null` for "outros". */
  known: KnownBadge | null;
  children: TreemapNode[];
}

/** The pruned subtree of `id`, `depth` levels down; blocks below `minFraction` of their parent merge. */
export function getTreemap(id: NodeId, depth: number, minFraction: number): Promise<TreemapNode> {
  return invoke<TreemapNode>("get_treemap", { id, depth, minFraction });
}

/** Mirrors `tree::NodeDetails`. */
export interface NodeDetails {
  node: NodeInfo;
  path: string;
  /** Whether it may be removed; null when nothing recognized is involved. */
  verdict: Verdict | null;
}

/** Mirrors `recognize::Verdict`: whether an item may go to the Recycle Bin, and why. */
export interface Verdict {
  safety: Safety;
  /** The recognized item behind the verdict (the item, a folder above it or one inside it). */
  nodeId: NodeId;
  name: string;
  kind: KnownKind;
  note: string | null;
  relation: Relation;
  /** The item itself has a known uninstaller. */
  canUninstall: boolean;
}

/** Mirrors `recognize::Relation`: the item is the recognized one, is inside it, or holds it. */
export type Relation = "own" | "partOf" | "holds";

/** Mirrors `tree::Others`: the children left out of a page, added together. */
export interface Others {
  count: number;
  size: number;
  fileCount: number;
}

/** Mirrors `tree::Children`. */
export interface Children {
  items: NodeInfo[];
  others: Others | null;
}

/** Mirrors `tree::Crumb`. */
export interface Crumb {
  id: NodeId;
  name: string;
}

export function getNode(id: NodeId): Promise<NodeDetails> {
  return invoke<NodeDetails>("get_node", { id });
}

/** The `limit` largest children of `id`; the rest come added together in `others`. */
export function getChildren(id: NodeId, limit: number): Promise<Children> {
  return invoke<Children>("get_children", { id, limit });
}

/** From the root down to `id`, both included. */
export function getBreadcrumb(id: NodeId): Promise<Crumb[]> {
  return invoke<Crumb[]>("get_breadcrumb", { id });
}

/** Mirrors `reports::FileEntry`. */
export interface FileEntry {
  node: NodeInfo;
  /** Full path of the folder that holds the file. */
  folder: string;
}

/** Mirrors `reports::ExtensionStat`. */
export interface ExtensionStat {
  /** Lowercase, without the dot; empty for files without an extension. */
  extension: string;
  category: Category;
  size: number;
  allocated: number | null;
  fileCount: number;
}

/** Mirrors `reports::ExtensionStats`. */
export interface ExtensionStats {
  items: ExtensionStat[];
  others: { extensionCount: number; size: number; fileCount: number } | null;
}

/** Mirrors `commands::TrashOutcome`. */
export interface TrashOutcome {
  freedBytes: number;
  freedFiles: number;
}

/** The `limit` largest files anywhere below `id`. */
export function topFiles(id: NodeId, limit: number, filter: FileFilter | null = null): Promise<FileEntry[]> {
  return invoke<FileEntry[]>("top_files", { id, limit, filter });
}

/** Mirrors `reports::FileFilter`: which files "Maiores arquivos" lists. */
export interface FileFilter {
  /** Smallest size, in bytes. */
  minSize: number;
  /** Only files last written before this time (unix seconds); null for any date. */
  modifiedBefore: number | null;
  category: Category | null;
  /** Leave out files of programs (recognized games and apps, Windows, Program Files, AppData...). */
  skipPrograms: boolean;
}

/** Space per file extension below `id`. */
export function topExtensions(id: NodeId, limit: number): Promise<ExtensionStats> {
  return invoke<ExtensionStats>("top_extensions", { id, limit });
}

export function revealInExplorer(id: NodeId): Promise<void> {
  return invoke<void>("reveal_in_explorer", { id });
}

/**
 * Name of Windows Defender's ransomware protection in each language of the app. A trash error
 * that mentions it was Defender blocking DiSpace (`controlled_folder_access` in
 * `src-tauri/src/error.rs`). Every language is checked: the error may predate a language switch.
 */
const CONTROLLED_FOLDER_ACCESS = ["Acesso controlado a pastas", "Controlled folder access", "Acceso controlado a carpetas"];

export function isBlockedByDefender(error: string): boolean {
  return CONTROLLED_FOLDER_ACCESS.some((name) => error.includes(name));
}

/**
 * Tells the back end which language to use for its messages and recognized names, and
 * recognizes the open result again in it. Resolves to true when that result changed.
 */
export function setBackendLanguage(lang: string): Promise<boolean> {
  return invoke<boolean>("set_language", { lang });
}

/** The language picked in the installer, as a Windows language id (1046, 1033…); null without the installer. */
export function installerLanguage(): Promise<number | null> {
  return invoke<number | null>("installer_language");
}

/** Opens the Windows Security page where DiSpace can be allowed through that protection. */
export function openRansomwareSettings(): Promise<void> {
  return invoke<void>("open_ransomware_settings");
}

/** Moves `id` to the Recycle Bin (never deletes for good). */
export function moveToTrash(id: NodeId): Promise<TrashOutcome> {
  return invoke<TrashOutcome>("move_to_trash", { id });
}

/** Mirrors `commands::CleanOutcome`. */
export interface CleanOutcome {
  freedBytes: number;
  freedFiles: number;
  /** Entries that stayed: in use, or too big for the Recycle Bin. */
  left: number;
}

/** Mirrors `commands::CleanProgress`. */
export interface CleanProgress {
  doneBytes: number;
  totalBytes: number;
  /** The entry being moved now. */
  currentPath: string;
}

/** Empties recognized caches: their contents go to the Recycle Bin, the folders stay. */
export function cleanItems(ids: NodeId[], onProgress: (progress: CleanProgress) => void): Promise<CleanOutcome> {
  const channel = new Channel<CleanProgress>();
  channel.onmessage = onProgress;
  return invoke<CleanOutcome>("clean_items", { ids, onEvent: channel });
}

/** Mirrors `uninstall_watch::UninstallEvent`. */
export type UninstallEvent =
  | {
      phase: "removing";
      /** 0 while the uninstaller is still asking its questions. */
      removedBytes: number;
      totalBytes: number;
      filesLeft: number;
    }
  | {
      phase: "done";
      freedBytes: number;
      leftBytes: number;
      /** The folder no longer exists (and left the tree). */
      gone: boolean;
    }
  | { phase: "cancelled" };

/** Opens the uninstaller of a recognized game or app and follows it until `done` or `cancelled`. */
export function uninstall(id: NodeId, onEvent: (event: UninstallEvent) => void): Promise<ScanId> {
  const channel = new Channel<UninstallEvent>();
  channel.onmessage = onEvent;
  return invoke<ScanId>("uninstall", { id, onEvent: channel });
}

/** Stops following the uninstaller, which goes on by itself. */
export function cancelUninstall(watchId: ScanId): Promise<void> {
  return invoke<void>("cancel_uninstall", { watchId });
}
