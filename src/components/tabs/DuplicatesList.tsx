import { useEffect, type MouseEvent, type ReactNode } from "react";
import { Copy, TriangleAlert } from "lucide-react";
import type { DuplicateGroup, NodeId, NodeInfo } from "../../lib/api";
import { CATEGORY_LABEL } from "../../lib/colors";
import { formatBytes, formatCount, formatDate, formatDuration, sentence, shortenPath } from "../../lib/format";
import { useScanStore, type DuplicatesJob } from "../../store/scanStore";
import { itemColor, ListMessage } from "./FileList";
import { useHoverCard } from "../common/HoverCard";

interface Props {
  folderId: NodeId;
  folderName: string;
  folderPath: string;
  /** Bumped when the tree changes: deleted files leave the result. */
  version: number;
  selectedId: NodeId | null;
  onSelect: (id: NodeId) => void;
  /** Double click: open the folder that holds the file, with the file selected. */
  onOpen: (file: NodeInfo) => void;
  onContextMenu: (node: NodeInfo, e: MouseEvent) => void;
}

/** Last part of a path ("C:\" stays whole). */
function baseName(path: string): string {
  const trimmed = path.replace(/[\\/]+$/, "");
  const last = trimmed.slice(trimmed.lastIndexOf("\\") + 1);
  return last === "" || /^[a-z]:$/i.test(trimmed) ? path : last;
}

/** Files with the same content below the folder on screen, searched on demand. */
export function DuplicatesList(props: Props) {
  const { folderId, folderName, folderPath, version } = props;
  const job = useScanStore((s) => s.duplicates);
  const start = useScanStore((s) => s.startDuplicates);
  const prune = useScanStore((s) => s.pruneDuplicates);

  // Files deleted since the search (here or in another tab) leave the list.
  useEffect(() => {
    void prune();
  }, [version, prune]);

  const searchHere = () => void start(folderId, folderPath);
  const elsewhere = job !== null && job.folderId !== folderId;
  const event = job?.event ?? null;
  const running = job !== null && (event === null || event.phase === "comparing" || event.phase === "checking");

  if (job === null) {
    return (
      <Intro>
        <button type="button" onClick={searchHere} className="btn btn-primario self-start rounded-xl px-3.5 py-1.5 text-sm">
          Procurar em {folderName}
        </button>
      </Intro>
    );
  }
  if (running) return <Progress job={job} />;
  if (event === null || event.phase !== "done") {
    return (
      <Intro>
        <p role={event?.phase === "error" ? "alert" : "status"} className="m-0 flex items-start gap-2 text-xs text-selo-texto">
          {event?.phase === "error" && <TriangleAlert size={14} strokeWidth={2} aria-hidden className="mt-px shrink-0" />}
          {event?.phase === "error"
            ? sentence(`Não deu para procurar: ${event.message}`)
            : "Busca cancelada. Nada foi apagado."}
        </p>
        <button type="button" onClick={searchHere} className="btn btn-primario self-start rounded-xl px-3.5 py-1.5 text-sm">
          Procurar em {folderName}
        </button>
      </Intro>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 flex-col gap-1.5 border-b border-areia px-[18px] py-3">
        <div className="flex items-baseline justify-between gap-3">
          <span className="font-display text-base font-extrabold">
            {event.groupCount === 0 ? "Nenhuma cópia" : `${formatBytes(event.wasted)} em cópias`}
          </span>
          <span className="shrink-0 text-xs text-argila-suave">
            {event.groupCount > 0 &&
              `${formatCount(event.groupCount)} ${event.groupCount === 1 ? "arquivo repetido" : "arquivos repetidos"}`}
          </span>
        </div>
        <p className="m-0 text-xs text-argila-suave">
          Em <span className="font-mono">{shortenPath(job.folderPath, 40)}</span>.{" "}
          {event.groupCount > 0 && "O primeiro de cada grupo é o mais antigo. Apague as cópias que sobram com o botão direito."}
        </p>
        {event.groupCount > event.groups.length && (
          <p className="m-0 text-xs text-argila-suave">Mostrando os {formatCount(event.groups.length)} que mais ocupam.</p>
        )}
        <button
          type="button"
          onClick={searchHere}
          className="btn self-start rounded-[8px] px-2 py-1 text-xs font-semibold text-selo-texto hover:bg-linha-hover"
        >
          {elsewhere ? `Procurar em ${folderName}` : "Procurar de novo"}
        </button>
      </div>
      {event.groups.length === 0 ? (
        <ListMessage>
          Nenhum arquivo de 1 MB ou mais aparece duas vezes aqui. Arquivos de programas, jogos, caches e do Windows não
          entram na busca.
        </ListMessage>
      ) : (
        <Groups groups={event.groups} {...props} />
      )}
    </div>
  );
}

/** What the tab does, before the first search (and after a failed one). */
function Intro({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 px-[18px] py-4">
      <span className="flex items-center gap-2 font-semibold">
        <Copy size={15} strokeWidth={2} aria-hidden className="shrink-0 text-argila-media" />
        Arquivos duplicados
      </span>
      <p className="m-0 text-xs text-argila-media">
        Procura, na pasta aberta e dentro dela, arquivos de 1 MB ou mais com exatamente o mesmo conteúdo, mesmo com
        nomes diferentes. Arquivos de programas, jogos, caches e do Windows ficam de fora, porque apagar uma cópia ali
        quebraria o programa.
      </p>
      <p className="m-0 text-xs text-argila-suave">
        O DiSpace precisa ler os arquivos para comparar, então pode levar alguns minutos numa pasta grande. Nada é
        apagado sem você pedir.
      </p>
      {children}
    </div>
  );
}

function Progress({ job }: { job: DuplicatesJob }) {
  const cancel = useScanStore((s) => s.cancelDuplicates);
  const event = job.event;
  let text = "Listando os arquivos do mesmo tamanho…";
  let fraction: number | null = null;
  if (event?.phase === "comparing") {
    text = `Comparando o começo dos arquivos: ${formatCount(event.done)} de ${formatCount(event.total)}`;
    fraction = event.total > 0 ? event.done / event.total : null;
  } else if (event?.phase === "checking") {
    text = `Conferindo os parecidos: ${formatBytes(event.doneBytes)} de ${formatBytes(event.totalBytes)}`;
    fraction = event.totalBytes > 0 ? event.doneBytes / event.totalBytes : null;
  }
  return (
    <div role="status" className="flex flex-col gap-2.5 px-[18px] py-4">
      <span className="flex items-center gap-2 font-semibold">
        <span aria-hidden className="h-2 w-2 shrink-0 rounded-full bg-destaque motion-safe:animate-pulse" />
        Procurando duplicados
      </span>
      <span className="font-mono text-xs text-argila-suave">{shortenPath(job.folderPath, 44)}</span>
      <div aria-hidden className="h-2 overflow-hidden rounded-full bg-areia">
        <div
          className="h-full rounded-full bg-destaque transition-[width]"
          style={{ width: fraction === null ? "4%" : `${Math.max(4, fraction * 100)}%` }}
        />
      </div>
      <span className="text-xs text-argila-media">{text}</span>
      <span className="text-xs text-argila-suave">{formatDuration(Date.now() - job.startedAt)}</span>
      <button
        type="button"
        onClick={() => void cancel()}
        disabled={job.searchId === null}
        className="btn btn-aviso self-start rounded-[9px] px-3 py-1 text-xs"
      >
        Cancelar
      </button>
    </div>
  );
}

function Groups({ groups, folderPath, selectedId, onSelect, onOpen, onContextMenu }: Props & { groups: DuplicateGroup[] }) {
  const hover = useHoverCard();
  return (
    <>
      {hover.card}
      <ul className="min-h-0 flex-1 overflow-auto" aria-label="Arquivos duplicados">
      {groups.map((group) => {
        const first = group.files[0];
        const copies = group.files.length;
        return (
          <li key={first.node.id} className="border-b border-areia/60 py-1.5">
            <div className="flex items-baseline justify-between gap-3 px-[18px] py-1">
              <span className="min-w-0 truncate text-[13px] font-semibold" title={first.node.name}>
                {first.node.name}
              </span>
              <span className="shrink-0 font-mono text-xs text-selo-texto">
                {formatBytes(group.size * (copies - 1))} a mais
              </span>
            </div>
            <span className="block px-[18px] text-[11px] text-argila-suave">
              {copies} cópias de {formatBytes(group.size)} · {CATEGORY_LABEL[first.node.category]}
            </span>
            <ul className="mt-1 flex flex-col">
              {group.files.map(({ node, folder }, index) => {
                const selected = node.id === selectedId;
                const where = folder.toLowerCase().startsWith(folderPath.toLowerCase())
                  ? folder.slice(folderPath.length).replace(/^[\\/]+/, "") || baseName(folderPath)
                  : folder;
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
                        node.modified !== null ? `Modificado em ${formatDate(node.modified)}` : null,
                        index === 0 ? "A cópia mais antiga" : null,
                        "Duplo clique abre a pasta · botão direito manda para a Lixeira",
                      ],
                    })}
                    className={`flex cursor-default items-center gap-2 py-1 pl-[26px] pr-[18px] text-xs ${
                      selected ? "bg-selo-fundo" : "hover:bg-linha-hover"
                    }`}
                  >
                    <span aria-hidden className="h-2 w-2 shrink-0 rounded-[3px]" style={{ background: itemColor(node) }} />
                    <span className="min-w-0 flex-1 truncate font-mono text-argila-media">
                      {where}
                      {node.name !== first.node.name && <span className="text-argila"> · {node.name}</span>}
                    </span>
                    <span className="shrink-0 text-argila-suave">
                      {index === 0 ? "mais antigo" : node.modified !== null ? formatDate(node.modified) : ""}
                    </span>
                  </li>
                );
              })}
            </ul>
          </li>
        );
      })}
      </ul>
    </>
  );
}
