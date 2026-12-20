import { useEffect, useState } from "react";
import { AppWindow, Archive, Gamepad2, Monitor, Store, type LucideIcon } from "lucide-react";
import { getIcon, type KnownBadge, type KnownKind } from "../../lib/api";

/** Drawn when the program has no icon of its own (parts of Windows, most caches). */
const KIND_ICON: Record<KnownKind, LucideIcon> = {
  game: Gamepad2,
  app: AppWindow,
  launcher: Store,
  system: Monitor,
  cache: Archive,
};

/** Pixels asked for: twice the size on screen, so it stays sharp on scaled displays. */
const LOAD_SIZE = 32;

/** Loaded icons for the whole session (the same program shows up in several lists). */
const loaded = new Map<string, string | null>();
const loading = new Map<string, Promise<string | null>>();

function loadIcon(key: string): Promise<string | null> {
  let pending = loading.get(key);
  if (pending === undefined) {
    pending = getIcon(key, LOAD_SIZE)
      .then((bytes) => (bytes.byteLength > 0 ? URL.createObjectURL(new Blob([bytes], { type: "image/png" })) : null))
      .catch(() => null)
      .then((url) => {
        loaded.set(key, url);
        return url;
      });
    loading.set(key, pending);
  }
  return pending;
}

/**
 * Icon of a recognized item: the program's own when it has one, else a drawing of its kind in
 * `color`. Takes the place of the color square of the lists.
 */
export function KnownIcon({
  badge,
  color,
  size = 16,
}: {
  badge: Pick<KnownBadge, "icon" | "kind">;
  color: string;
  size?: number;
}) {
  const key = badge.icon;
  const [url, setUrl] = useState<string | null | undefined>(() => (key === null ? null : loaded.get(key)));

  useEffect(() => {
    if (key === null) {
      setUrl(null);
      return;
    }
    if (loaded.has(key)) {
      setUrl(loaded.get(key));
      return;
    }
    let alive = true;
    setUrl(undefined);
    void loadIcon(key).then((found) => alive && setUrl(found));
    return () => {
      alive = false;
    };
  }, [key]);

  // Still loading: keep the room, so the name does not move when the icon arrives.
  if (url === undefined) return <span aria-hidden className="shrink-0" style={{ width: size, height: size }} />;
  if (url !== null) {
    return <img src={url} alt="" aria-hidden draggable={false} className="shrink-0" style={{ width: size, height: size }} />;
  }
  const Fallback = KIND_ICON[badge.kind];
  return <Fallback aria-hidden size={size} strokeWidth={2} className="shrink-0" style={{ color }} />;
}
