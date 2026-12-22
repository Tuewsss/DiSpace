import type { KnownBadge, KnownSource } from "../../lib/api";
import { useT, type Messages } from "../../i18n";

/** The game stores and the short tag of their games (brand names, the same in every language). */
const STORE_TAG: Partial<Record<KnownSource, string>> = {
  steam: "Steam",
  epic: "Epic",
  gog: "GOG",
  ubisoft: "Ubisoft",
  ea: "EA",
  riot: "Riot",
  battleNet: "Battle.net",
  xbox: "Xbox",
};

type StoreSource = keyof Messages["known"]["storeGame"];

function isStore(source: KnownSource): source is KnownSource & StoreSource {
  return STORE_TAG[source] !== undefined;
}

/** Short text of the tag: the store for games ("Steam", "Epic"...), the kind otherwise. */
function tagText(t: Messages, badge: Pick<KnownBadge, "kind" | "source">): string {
  const store = STORE_TAG[badge.source];
  return badge.kind === "game" && store !== undefined ? store : t.known.kind[badge.kind];
}

/** One line for hover texts: "Jogo da Steam", "Programa instalado", "Parte do Windows"... */
export function badgeHint(t: Messages, badge: Pick<KnownBadge, "kind" | "source">): string {
  const m = t.known;
  switch (badge.kind) {
    case "game":
      return isStore(badge.source) ? m.storeGame[badge.source] : m.gameInstalled;
    case "launcher":
      return m.launcher;
    case "app":
      return m.app;
    case "system":
      return m.system;
    case "cache":
      return m.cache;
  }
}

/** Small tag next to the name of a recognized item. */
export function KnownTag({ badge }: { badge: Pick<KnownBadge, "kind" | "source"> }) {
  const t = useT();
  return (
    <span className="shrink-0 rounded-md bg-areia px-1.5 py-px text-[11px] font-semibold text-argila-media">
      {tagText(t, badge)}
    </span>
  );
}
