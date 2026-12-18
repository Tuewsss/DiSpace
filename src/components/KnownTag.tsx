import type { KnownBadge, KnownKind, Safety } from "../lib/api";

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

/** Short text of the tag: the store for Steam games ("Steam"), the kind otherwise. */
export function tagText(badge: KnownBadge): string {
  return badge.source === "steam" && badge.kind === "game" ? "Steam" : KIND_LABEL[badge.kind];
}

/** One line for hover texts: "Jogo da Steam", "App instalado", "Parte do Windows"... */
export function badgeHint(badge: KnownBadge): string {
  if (badge.source === "steam") return badge.kind === "game" ? "Jogo da Steam" : KIND_LABEL[badge.kind];
  if (badge.source === "registry") return badge.kind === "game" ? "Jogo instalado" : "Programa instalado";
  return badge.kind === "cache" ? "Cache" : "Parte do Windows";
}

/** Small tag next to the name of a recognized item. */
export function KnownTag({ badge }: { badge: KnownBadge }) {
  return (
    <span className="shrink-0 rounded-md bg-areia px-1.5 py-px text-[11px] font-semibold text-argila-media">
      {tagText(badge)}
    </span>
  );
}
