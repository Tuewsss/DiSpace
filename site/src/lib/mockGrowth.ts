import { tr } from "./i18n";
import { at } from "./mockDisk";

// O que cresceu no disco de exemplo desde a última limpeza: o tamanho de agora vem do mockDisk e
// só o de antes é inventado aqui.

export interface GrowthItem {
  name: string;
  parent: string;
  before: number;
  now: number;
}

function grew(before: number, ...path: string[]): GrowthItem {
  return {
    name: path[path.length - 1],
    parent: ["C:", ...path.slice(0, -1)].join("\\") + (path.length === 1 ? "\\" : ""),
    before,
    now: at(...path).size,
  };
}

/** Do que mais cresceu para o que menos cresceu. */
export const GROWTH_ITEMS: GrowthItem[] = [
  grew(7, "Users", tr("Vídeos", "Videos"), tr("Gravações de tela", "Screen recordings")),
  grew(26, "Games", tr("Mundo Aberto RPG", "Open World RPG")),
  grew(3, "Users", "AppData", tr("Shaders dos jogos", "Game shaders")),
  grew(18, "Downloads"),
  grew(7, "Users", "AppData", tr("Cache do navegador", "Browser cache")),
];

export const GROWTH_TOTAL = GROWTH_ITEMS.reduce((total, item) => total + item.now - item.before, 0);
