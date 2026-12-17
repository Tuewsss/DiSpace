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
    folder("Vídeos", "video", [
      file("Viagem 2025.mp4", 21, "video"),
      folder("Gravações de tela", "video", [
        file("partida-final.mp4", 7.4, "video"),
        file("tutorial-planilha.mp4", 5.1, "video"),
        file("reuniao-segunda.mkv", 3.9, "video"),
        file("bug-do-jogo.mp4", 2.6, "video"),
      ]),
      file("Aniversário da vó.mov", 12, "video"),
      file("Formatura.mp4", 8, "video"),
      file("melhores-momentos.mp4", 4, "video"),
    ]),
    folder("AppData", "appData", [
      folder("Cache de música", "appData", 14),
      folder("Temp", "other", 11),
      folder("Cache do navegador", "appData", 9),
      folder("Shaders dos jogos", "appData", 8),
      folder("Pacotes de código", "document", 6),
    ]),
    folder("Documentos", "archive", [
      file("Backup do celular.zip", 11, "archive"),
      folder("Faculdade", "document", 7),
      folder("Livros em PDF", "document", 3),
      folder("Planilhas", "document", 3),
      folder("Impostos", "document", 2),
    ]),
    folder("Imagens", "image", [
      folder("Fotos 2024", "image", 9),
      folder("Fotos 2025", "image", 8),
      folder("Prints", "image", 3),
      folder("Papéis de parede", "image", 2),
    ]),
    folder("OneDrive", "document", 14),
    folder("Área de Trabalho", "other", 8),
  ]),
  folder("Games", "appData", [
    folder("Corrida Turbo", "appData", 38),
    folder("Mundo Aberto RPG", "appData", [
      file("dados.pak", 22, "appData"),
      file("texturas-4k.pak", 8, "appData"),
      folder("dublagem-pt-br", "other", 3),
      folder("mods", "appDataLight", 1),
    ]),
    folder("Tiro Tático", "appData", 27),
    folder("Simulador de Ônibus", "appDataLight", 15),
    folder("Fazendinha", "appDataLight", 6),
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
    folder("Editor de Vídeo Pro", "system", 9),
    folder("Suíte de Escritório", "document", 7),
    folder("IDE de Código", "system", 5),
    folder("Drivers de vídeo", "system", 4),
    folder("Antivírus", "system", 2),
    folder("Navegador", "system", 1),
  ]),
  folder("Downloads", "archive", [
    file("instalador-jogo.iso", 9, "archive"),
    file("filme-legendado.mkv", 5, "video"),
    file("setup-editor.exe", 3, "system"),
    file("fotos-da-festa.zip", 3, "archive"),
    file("drivers.zip", 2, "archive"),
  ]),
  file("pagefile.sys", 16, "image"),
  file("hiberfil.sys", 13, "appDataLight"),
  folder("outros", "other", [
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

export function formatGb(size: number): string {
  if (size < 1) return `${Math.round(size * 1024)} MB`;
  if (size < 10) return `${size.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} GB`;
  return `${Math.round(size)} GB`;
}
