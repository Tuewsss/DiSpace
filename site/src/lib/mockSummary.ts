import { tr } from "./i18n";
import { MOCK_ROOT, type MockNode } from "./mockDisk";

// Resumo do disco de exemplo, calculado a partir do mesmo C: da prévia do topo (mockDisk.ts).
// Os grupos seguem as regras do app: cada GB entra em um grupo só, os caches seguros ficam de
// fora dos cartões (aparecem em "Dá para liberar") e o que não é reconhecido cai em "Outros".

export interface SummaryItem {
  name: string;
  size: number;
}

export interface SummaryPart {
  id: "games" | "apps" | "system" | "personal" | "other";
  title: string;
  /** Classe com a cor do grupo, a mesma do app. */
  color: string;
  size: number;
  /** "5 jogos"; ausente em "Outros", como no app. */
  count?: string;
  top: SummaryItem[];
}

/** Pasta ou arquivo do disco de exemplo; falha alto se alguém renomear o item no mockDisk. */
function at(...path: string[]): MockNode {
  let node = MOCK_ROOT;
  for (const name of path) {
    const next = node.children?.find((child) => child.name === name);
    if (!next) throw new Error(`mockSummary: "${path.join("\\")}" não existe no mockDisk`);
    node = next;
  }
  return node;
}

function sum(items: SummaryItem[]): number {
  return items.reduce((total, item) => total + item.size, 0);
}

function largest(items: SummaryItem[]): SummaryItem[] {
  return [...items].sort((a, b) => b.size - a.size).slice(0, 3);
}

const windows = at("Windows");
const appData = at("Users", "AppData");
const pageFile = at("pagefile.sys");
const hibernation = at("hiberfil.sys");

const windowsCaches = [at("Windows", "Temp"), at("Windows", "SoftwareDistribution")];
const safeCaches = [
  ...windowsCaches,
  at("Users", "AppData", "Temp"),
  at("Users", "AppData", tr("Cache do navegador", "Browser cache")),
  at("Users", "AppData", tr("Shaders dos jogos", "Game shaders")),
];

const games = at("Games").children ?? [];
const apps = at("Program Files").children ?? [];
const personal = [...(at("Users").children ?? []).filter((child) => child !== appData), at("Downloads")];
const systemSize = windows.size - sum(windowsCaches) + pageFile.size + hibernation.size;

export const SUMMARY_TOTAL = MOCK_ROOT.size;
export const FREEABLE = { size: sum(safeCaches), count: safeCaches.length };

const recognized: SummaryPart[] = [
  {
    id: "games",
    title: tr("Jogos", "Games"),
    color: "bg-cat-video",
    size: sum(games),
    count: tr(`${games.length} jogos`, `${games.length} games`),
    top: largest(games),
  },
  {
    id: "apps",
    title: "Apps",
    color: "bg-cat-app-data",
    size: sum(apps),
    count: `${apps.length} apps`,
    top: largest(apps),
  },
  {
    id: "system",
    title: tr("Sistema", "System"),
    color: "bg-cat-system",
    size: systemSize,
    // Windows, System32, WinSxS, Installer e os arquivos de paginação e hibernação.
    count: tr("6 itens", "6 items"),
    top: [
      { name: tr("Arquivo de paginação", "Page file"), size: pageFile.size },
      { name: tr("Arquivo de hibernação", "Hibernation file"), size: hibernation.size },
      { name: tr("Sistema do Windows", "Windows system"), size: at("Windows", "System32").size },
    ],
  },
  {
    id: "personal",
    title: tr("Seus arquivos", "Your files"),
    color: "bg-cat-document",
    size: sum(personal),
    count: tr(`${personal.length} pastas`, `${personal.length} folders`),
    top: largest(personal),
  },
];

/** Os cinco grupos; "Outros" é o que sobra, então a soma com os caches sempre fecha no total. */
export const SUMMARY_PARTS: SummaryPart[] = [
  ...recognized,
  {
    id: "other",
    title: tr("Outros", "Other"),
    color: "bg-cat-other",
    size: SUMMARY_TOTAL - FREEABLE.size - recognized.reduce((total, part) => total + part.size, 0),
    top: [],
  },
];
