import { LOCALE, tr } from "./i18n";

// A made-up C: drive for the interactive preview on the home page. Every name and number here is
// illustrative: it is not a measurement and must never be presented as one.

export type Category =
  | "video"
  | "appData"
  | "appDataLight"
  | "system"
  | "document"
  | "image"
  | "archive"
  | "other";

export interface MockNode {
  name: string;
  /** Size in GB. For folders with children it is the sum of the children. */
  size: number;
  category: Category;
  kind: "folder" | "file";
  children?: MockNode[];
}

function file(name: string, size: number, category: Category): MockNode {
  return { name, size, category, kind: "file" };
}

/** A folder; without children it is shown but cannot be opened. */
function folder(name: string, category: Category, content: number | MockNode[]): MockNode {
  if (typeof content === "number") return { name, size: content, category, kind: "folder" };
  const children = [...content].sort((a, b) => b.size - a.size);
  const size = children.reduce((total, child) => total + child.size, 0);
  return { name, size, category, kind: "folder", children };
}

export const DISK_LABEL = "C:";
export const DISK_CAPACITY_GB = 476;

export const MOCK_ROOT: MockNode = folder("C:\\", "video", [
  folder("Users", "video", [
    folder(tr("Vídeos", "Videos"), "video", [
      file(tr("Viagem 2025.mp4", "Trip 2025.mp4"), 21, "video"),
      folder(tr("Gravações de tela", "Screen recordings"), "video", [
        file(tr("partida-final.mp4", "final-match.mp4"), 7.4, "video"),
        file(tr("tutorial-planilha.mp4", "spreadsheet-tutorial.mp4"), 5.1, "video"),
        file(tr("reuniao-segunda.mkv", "monday-meeting.mkv"), 3.9, "video"),
        file(tr("bug-do-jogo.mp4", "game-bug.mp4"), 2.6, "video"),
      ]),
      file(tr("Aniversário da vó.mov", "Grandma's birthday.mov"), 12, "video"),
      file(tr("Formatura.mp4", "Graduation.mp4"), 8, "video"),
      file(tr("melhores-momentos.mp4", "highlights.mp4"), 4, "video"),
    ]),
    folder("AppData", "appData", [
      folder(tr("Cache de música", "Music cache"), "appData", 14),
      folder("Temp", "other", 11),
      folder(tr("Cache do navegador", "Browser cache"), "appData", 9),
      folder(tr("Shaders dos jogos", "Game shaders"), "appData", 8),
      folder(tr("Pacotes de código", "Code packages"), "document", 6),
    ]),
    folder(tr("Documentos", "Documents"), "archive", [
      file(tr("Backup do celular.zip", "Phone backup.zip"), 11, "archive"),
      folder(tr("Faculdade", "College"), "document", 7),
      folder(tr("Livros em PDF", "PDF books"), "document", 3),
      folder(tr("Planilhas", "Spreadsheets"), "document", 3),
      folder(tr("Impostos", "Taxes"), "document", 2),
    ]),
    folder(tr("Imagens", "Pictures"), "image", [
      folder(tr("Fotos 2024", "Photos 2024"), "image", 9),
      folder(tr("Fotos 2025", "Photos 2025"), "image", 8),
      folder(tr("Prints", "Screenshots"), "image", 3),
      folder(tr("Papéis de parede", "Wallpapers"), "image", 2),
    ]),
    folder("OneDrive", "document", 14),
    folder(tr("Área de Trabalho", "Desktop"), "other", 8),
  ]),
  folder("Games", "appData", [
    folder(tr("Corrida Turbo", "Turbo Racing"), "appData", 38),
    folder(tr("Mundo Aberto RPG", "Open World RPG"), "appData", [
      file(tr("dados.pak", "data.pak"), 22, "appData"),
      file(tr("texturas-4k.pak", "textures-4k.pak"), 8, "appData"),
      folder(tr("dublagem-pt-br", "voice-pack-en"), "other", 3),
      folder("mods", "appDataLight", 1),
    ]),
    folder(tr("Tiro Tático", "Tactical Shooter"), "appData", 27),
    folder(tr("Simulador de Ônibus", "Bus Simulator"), "appDataLight", 15),
    folder(tr("Fazendinha", "Little Farm"), "appDataLight", 6),
  ]),
  folder("Windows", "system", [
    folder("System32", "system", 12),
    folder("WinSxS", "system", 9),
    folder("Installer", "archive", 5),
    folder("SoftwareDistribution", "archive", 4),
    folder("Temp", "other", 3),
    folder("Fonts", "document", 1),
  ]),
  folder("Program Files", "document", [
    folder(tr("Editor de Vídeo Pro", "Video Editor Pro"), "system", 9),
    folder(tr("Suíte de Escritório", "Office Suite"), "document", 7),
    folder(tr("IDE de Código", "Code IDE"), "system", 5),
    folder(tr("Drivers de vídeo", "Graphics drivers"), "system", 4),
    folder(tr("Antivírus", "Antivirus"), "system", 2),
    folder(tr("Navegador", "Browser"), "system", 1),
  ]),
  folder("Downloads", "archive", [
    file(tr("instalador-jogo.iso", "game-installer.iso"), 9, "archive"),
    file(tr("filme-legendado.mkv", "movie-subtitled.mkv"), 5, "video"),
    file("setup-editor.exe", 3, "system"),
    file(tr("fotos-da-festa.zip", "party-photos.zip"), 3, "archive"),
    file("drivers.zip", 2, "archive"),
  ]),
  file("pagefile.sys", 16, "image"),
  file("hiberfil.sys", 13, "appDataLight"),
  folder(tr("outros", "other"), "other", [
    folder("ProgramData", "system", 5),
    folder("Recovery", "system", 2),
    folder("$Recycle.Bin", "other", 1.5),
    folder("PerfLogs", "other", 0.5),
  ]),
]);

/** The node at the end of a path of names, starting below the root. */
export function nodeAt(path: string[]): MockNode {
  let node = MOCK_ROOT;
  for (const name of path) {
    const next = node.children?.find((child) => child.name === name);
    if (!next) return node;
    node = next;
  }
  return node;
}

/** Pasta ou arquivo do disco de exemplo; falha alto se alguém renomear o item aqui em cima. */
export function at(...path: string[]): MockNode {
  let node = MOCK_ROOT;
  for (const name of path) {
    const next = node.children?.find((child) => child.name === name);
    if (!next) throw new Error(`mockDisk: "${path.join("\\")}" não existe no disco de exemplo`);
    node = next;
  }
  return node;
}

export function formatGb(size: number): string {
  if (size < 1) return `${Math.round(size * 1024)} MB`;
  if (size < 10) return `${size.toLocaleString(LOCALE, { maximumFractionDigits: 1 })} GB`;
  return `${Math.round(size)} GB`;
}
