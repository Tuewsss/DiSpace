import { tr } from "./i18n";
import { at } from "./mockDisk";

// Alguns itens reconhecidos do disco de exemplo. As etiquetas seguem as regras do app: jogos e
// programas pedem cuidado, caches recriados pelos programas podem ser limpos e o Windows não se mexe.

export type Safety = "safe" | "caution" | "keep";

export interface KnownItem {
  name: string;
  /** Loja do jogo ou tipo do item, como no selo do app. */
  tag: string;
  detail: string;
  /** O detalhe é um caminho (fonte mono), como o app faz com caches e partes do Windows. */
  isPath?: boolean;
  size: number;
  safety: Safety;
  /** Cor do quadrado com a inicial, a mesma do tipo no app. */
  color: string;
}

const GAME_OR_APP = { safety: "caution", color: "bg-cat-app-data" } as const;
const CACHE = { tag: "Cache", isPath: true, safety: "safe", color: "bg-cat-archive" } as const;

const racing = at("Games", tr("Corrida Turbo", "Turbo Racing"));
const rpg = at("Games", tr("Mundo Aberto RPG", "Open World RPG"));
const editor = at("Program Files", tr("Editor de Vídeo Pro", "Video Editor Pro"));

/** Do maior para o menor, como na aba do app. */
export const KNOWN_ITEMS: KnownItem[] = [
  { name: racing.name, tag: "Steam", detail: tr("Jogo da Steam", "Steam game"), size: racing.size, ...GAME_OR_APP },
  { name: rpg.name, tag: "Epic", detail: tr("Jogo da Epic Games", "Epic Games game"), size: rpg.size, ...GAME_OR_APP },
  {
    name: tr("Arquivo de paginação", "Page file"),
    tag: tr("Sistema", "System"),
    detail: "C:\\pagefile.sys",
    isPath: true,
    size: at("pagefile.sys").size,
    safety: "keep",
    color: "bg-cat-system",
  },
  { name: editor.name, tag: "App", detail: tr("Programa instalado", "Installed program"), size: editor.size, ...GAME_OR_APP },
  {
    name: tr("Cache do navegador", "Browser cache"),
    detail: "AppData\\Local",
    size: at("Users", "AppData", tr("Cache do navegador", "Browser cache")).size,
    ...CACHE,
  },
  {
    name: tr("Cache de shaders", "Shader cache"),
    detail: "AppData\\Local",
    size: at("Users", "AppData", tr("Shaders dos jogos", "Game shaders")).size,
    ...CACHE,
  },
];
