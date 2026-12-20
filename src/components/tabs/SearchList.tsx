import { useEffect, useState, type MouseEvent } from "react";
import { File, Folder, Search } from "lucide-react";
import { searchNames, type NodeId, type NodeInfo, type SearchHits } from "../../lib/api";
import { CATEGORY_LABEL } from "../../lib/colors";
import { formatBytes, formatCount, formatDate, sentence } from "../../lib/format";
import { useHoverCard } from "../common/HoverCard";
import { itemColor, ListMessage } from "./FileList";

/** How many results the panel shows (the largest). */
const LIMIT = 200;
/** Pause after the last key before searching. */
const DEBOUNCE_MS = 180;

interface Props {
  query: string;
  /** Path of the scanned folder: results show their path from there. */
  rootPath: string;
  /** Bumped when the tree changes: deleted items leave the results. */
  version: number;
  selectedId: NodeId | null;
  onSelect: (id: NodeId) => void;
  /** Double click: show the item in the map (a folder opens, a file is selected in its folder). */
  onOpen: (node: NodeInfo) => void;
  onContextMenu: (node: NodeInfo, e: MouseEvent) => void;
}

/** `name` with the part that matched `query` highlighted (first match, any case). */
function Highlighted({ name, query }: { name: string; query: string }) {
  const at = name.toLowerCase().indexOf(query.toLowerCase());
  if (at < 0 || query === "") return <>{name}</>;
  return (
    <>
      {name.slice(0, at)}
      <mark className="rounded-[3px] bg-selo-fundo px-px text-selo-texto">{name.slice(at, at + query.length)}</mark>
      {name.slice(at + query.length)}
    </>
  );
}

/** The results of the name search, in place of the tab while the search is open. */
export function SearchList({ query, rootPath, version, selectedId, onSelect, onOpen, onContextMenu }: Props) {
  const text = query.trim();
  const [hits, setHits] = useState<SearchHits | null>(null);
  const [error, setError] = useState<string | null>(null);
  const hover = useHoverCard();

  useEffect(() => {
    if (text === "") {
      setHits(null);
      return;
    }
    let alive = true;
    const timer = window.setTimeout(() => {
      searchNames(text, LIMIT)
        .then((found) => {
          if (!alive) return;
          setError(null);
          setHits(found);
        })
        .catch((err: unknown) => alive && setError(String(err)));
    }, DEBOUNCE_MS);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [text, version]);

  const where = (folder: string) => {
    const inside = folder.toLowerCase().startsWith(rootPath.toLowerCase());
    return (inside ? folder.slice(rootPath.length).replace(/^[\\/]+/, "") : folder) || rootPath;
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {hover.card}
      <div className="flex shrink-0 items-baseline justify-between gap-3 border-b border-areia px-[18px] py-3.5 text-xs">
        <span className="font-semibold text-argila-suave">Busca por nome</span>
        {hits !== null && text !== "" && (
          <span className="text-argila-suave">
            {hits.total === 0
              ? "nada encontrado"
              : `${formatCount(hits.total)} ${hits.total === 1 ? "resultado" : "resultados"}`}
          </span>
        )}
      </div>

      {error !== null ? (
        <ListMessage error>{sentence(`Não deu para buscar: ${error}`)}</ListMessage>
      ) : text === "" ? (
        <div className="flex flex-col items-center gap-2 px-8 py-10 text-center">
          <Search size={22} strokeWidth={1.75} aria-hidden className="text-argila-suave" />
          <p className="m-0 text-sm text-argila-media">Digite parte do nome de um arquivo ou pasta.</p>
          <p className="m-0 text-xs text-argila-suave">
            A busca vale para toda a análise, sem diferença entre maiúsculas e minúsculas. Os maiores aparecem
            primeiro.
          </p>
        </div>
      ) : hits === null ? (
        <ListMessage>Buscando…</ListMessage>
      ) : hits.items.length === 0 ? (
        <ListMessage>Nenhum arquivo ou pasta com “{text}” no nome.</ListMessage>
      ) : (
        <>
          <ul className="min-h-0 flex-1 overflow-auto" aria-label="Resultados da busca">
            {hits.items.map(({ node, folder }) => {
              const selected = node.id === selectedId;
              const isDir = node.kind === "dir";
              const Icon = isDir ? Folder : File;
              return (
                <li
                  key={node.id}
                  aria-selected={selected}
                  onClick={() => onSelect(node.id)}
                  onDoubleClick={() => onOpen(node)}
                  onContextMenu={(e) => {
                    onSelect(node.id);
                    onContextMenu(node, e);
                  }}
                  {...hover.bind({
                    title: node.name,
                    path: folder,
                    lines: [
                      isDir ? `Pasta · ${formatCount(node.fileCount)} arquivos` : CATEGORY_LABEL[node.category],
                      node.modified !== null ? `Modificado em ${formatDate(node.modified)}` : null,
                      isDir ? "Duplo clique abre a pasta no mapa" : "Duplo clique mostra o arquivo no mapa",
                    ],
                  })}
                  className={`flex cursor-default items-center gap-2.5 border-b border-areia/60 px-[18px] py-2.5 ${
                    selected ? "bg-selo-fundo" : "hover:bg-linha-hover"
                  }`}
                >
                  <Icon size={16} strokeWidth={2} aria-hidden className="shrink-0" style={{ color: itemColor(node) }} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-[13px] font-semibold">
                      <Highlighted name={node.name} query={text} />
                    </span>
                    <span className="truncate font-mono text-[11px] text-argila-suave">{where(folder)}</span>
                  </span>
                  <span className="shrink-0 font-mono text-xs text-argila-media">{formatBytes(node.size)}</span>
                </li>
              );
            })}
          </ul>
          {hits.total > hits.items.length && (
            <p className="m-0 shrink-0 border-t border-areia px-[18px] py-2 text-xs text-argila-suave">
              Mostrando os {formatCount(hits.items.length)} maiores. Digite mais para afinar a busca.
            </p>
          )}
        </>
      )}
    </div>
  );
}
