import { create } from "zustand";
import { check, type Update } from "@tauri-apps/plugin-updater";

/** Where the update flow is. `upToDate` only follows a check started from the settings menu. */
export type UpdateStatus =
  | { kind: "idle" }
  | { kind: "checking" }
  | { kind: "upToDate" }
  | { kind: "available"; version: string }
  | { kind: "installing"; version: string; downloaded: number; total: number | null }
  | { kind: "error"; during: "check" | "install"; message: string };

interface UpdateState {
  status: UpdateStatus;
  /** "Depois" hides the banner until the next check finds the update again. */
  bannerDismissed: boolean;
  /** Check for updates when the app opens (remembered between runs). */
  checkOnStart: boolean;
  setCheckOnStart: (on: boolean) => void;
  /** `manual`: started by the user, so errors and "up to date" are shown. */
  checkForUpdate: (manual: boolean) => Promise<void>;
  installUpdate: () => Promise<void>;
  dismissBanner: () => void;
}

const CHECK_ON_START_KEY = "dispace.checkUpdatesOnStart";

function readCheckOnStart(): boolean {
  try {
    return localStorage.getItem(CHECK_ON_START_KEY) !== "false";
  } catch {
    return true;
  }
}

// The update found by the last check. It holds a resource on the Rust side, so it lives outside the state.
let pending: Update | null = null;

async function replacePending(next: Update | null): Promise<void> {
  const old = pending;
  pending = next;
  if (old !== null) await old.close().catch(() => undefined);
}

export const useUpdateStore = create<UpdateState>((set, get) => ({
  status: { kind: "idle" },
  bannerDismissed: false,
  checkOnStart: readCheckOnStart(),

  setCheckOnStart: (on) => {
    try {
      localStorage.setItem(CHECK_ON_START_KEY, String(on));
    } catch {
      // Not remembered, but still applies to this run.
    }
    set({ checkOnStart: on });
  },

  checkForUpdate: async (manual) => {
    const kind = get().status.kind;
    if (kind === "checking" || kind === "installing") return;
    set({ status: { kind: "checking" } });
    try {
      const update = await check({ timeout: 15_000 });
      await replacePending(update);
      if (update !== null) {
        set({ status: { kind: "available", version: update.version }, bannerDismissed: false });
      } else {
        set({ status: manual ? { kind: "upToDate" } : { kind: "idle" } });
      }
    } catch (err) {
      console.error("update check failed:", err);
      // A failed automatic check stays silent: being offline is not the user's problem.
      set({
        status: manual
          ? { kind: "error", during: "check", message: "Não deu para procurar atualizações. Confira a internet e tente de novo." }
          : { kind: "idle" },
      });
    }
  },

  installUpdate: async () => {
    const update = pending;
    if (update === null) return;
    set({ status: { kind: "installing", version: update.version, downloaded: 0, total: null } });
    let downloaded = 0;
    try {
      // On Windows this closes the app, runs the installer and opens the new version.
      await update.downloadAndInstall((event) => {
        if (event.event === "Started") {
          set({ status: { kind: "installing", version: update.version, downloaded: 0, total: event.data.contentLength ?? null } });
        } else if (event.event === "Progress") {
          downloaded += event.data.chunkLength;
          const status = get().status;
          if (status.kind === "installing") set({ status: { ...status, downloaded } });
        }
      });
    } catch (err) {
      console.error("update install failed:", err);
      set({
        status: {
          kind: "error",
          during: "install",
          message: "Não deu para instalar a atualização. Tente de novo mais tarde ou baixe a versão nova no site.",
        },
        bannerDismissed: false,
      });
    }
  },

  dismissBanner: () => set({ bannerDismissed: true }),
}));
