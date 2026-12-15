// Typed wrappers around Tauri `invoke`. Types mirror the Rust structs (serde camelCase).
import { Channel, invoke } from "@tauri-apps/api/core";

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
  totalBytes: number;
  freeBytes: number;
}

export function listDrives(): Promise<DriveInfo[]> {
  return invoke<DriveInfo[]>("list_drives");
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

/** Starts a scan; events arrive in `onEvent` until `done`, `error` or `cancelled`. */
export function startScan(path: string, onEvent: (event: ScanEvent) => void): Promise<ScanId> {
  const channel = new Channel<ScanEvent>();
  channel.onmessage = onEvent;
  return invoke<ScanId>("start_scan", { path, onEvent: channel });
}

export function cancelScan(scanId: ScanId): Promise<void> {
  return invoke<void>("cancel_scan", { scanId });
}

/** Mirrors `tree::SkipReason`. */
export type SkipReason = "accessDenied" | "reparsePoint" | "error";

/** Mirrors `tree::EntryKind`. */
export type EntryKind = "file" | "dir" | "skipped";

/** Mirrors `category::Category`. */
export type Category = "video" | "image" | "audio" | "code" | "system" | "archive" | "other";

/** Mirrors `tree::NodeInfo`. */
export interface NodeInfo {
  id: NodeId;
  parent: NodeId | null;
  name: string;
  kind: EntryKind;
  skipReason: SkipReason | null;
  size: number;
  fileCount: number;
  /** Direct children; a folder can only be entered when this is not 0. */
  childCount: number;
  /** Unix timestamp in seconds. */
  modified: number | null;
  /** By extension for files; the category holding most bytes for folders. */
  category: Category;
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
}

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
