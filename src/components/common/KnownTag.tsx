import type { KnownBadge, KnownKind, KnownSource, Safety } from "../../lib/api";

export const KIND_LABEL: Record<KnownKind, string> = {
  game: "Jogo",
  app: "App",
  launcher: "Launcher",
  system: "Sistema",
  cache: "Cache",
};

export const SAFETY_LABEL: Record<Safety, string> = {
  safe: "Pode limpar",
  caution: "Cuidado",
  keep: "Não mexer",
};

/** The game stores: the tag text and the hover line of their games. */
const STORE: Partial<Record<KnownSource, { tag: string; game: string }>> = {
  steam: { tag: "Steam", game: "Jogo da Steam" },
  epic: { tag: "Epic", game: "Jogo da Epic Games" },
  gog: { tag: "GOG", game: "Jogo da GOG" },
  ubisoft: { tag: "Ubisoft", game: "Jogo da Ubisoft" },
  ea: { tag: "EA", game: "Jogo da EA" },
  riot: { tag: "Riot", game: "Jogo da Riot Games" },
  battleNet: { tag: "Battle.net", game: "Jogo do Battle.net" },
  xbox: { tag: "Xbox", game: "Jogo do app Xbox" },
};

/** Short text of the tag: the store for games ("Steam", "Epic"...), the kind otherwise. */
export function tagText(badge: Pick<KnownBadge, "kind" | "source">): string {
  const store = STORE[badge.source];
  return badge.kind === "game" && store !== undefined ? store.tag : KIND_LABEL[badge.kind];
}

/** One line for hover texts: "Jogo da Steam", "Programa instalado", "Parte do Windows"... */
export function badgeHint(badge: Pick<KnownBadge, "kind" | "source">): string {
  switch (badge.kind) {
    case "game":
      return STORE[badge.source]?.game ?? "Jogo instalado";
    case "launcher":
      return "Launcher de jogos";
    case "app":
      return "Programa instalado";
    case "system":
      return "Parte do Windows";
    case "cache":
      return "Cache";
  }
}

/** Small tag next to the name of a recognized item. */
export function KnownTag({ badge }: { badge: Pick<KnownBadge, "kind" | "source"> }) {
  return (
    <span className="shrink-0 rounded-md bg-areia px-1.5 py-px text-[11px] font-semibold text-argila-media">
      {tagText(badge)}
    </span>
  );
}
