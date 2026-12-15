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
