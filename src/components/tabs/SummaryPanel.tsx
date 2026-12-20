import { useEffect, useState } from "react";
import { ChevronRight, Folder, FolderX, History, Link2, Sparkles } from "lucide-react";
import {
  getGrowth,
  getSummary,
  type Change,
  type Growth,
  type NodeId,
  type Summary,
  type SummaryGroup,
  type SummaryItem,
} from "../../lib/api";
import { CATEGORY_COLOR } from "../../lib/colors";
import { formatBytes, formatCount, formatDateTime, formatDelta, formatPercent, sentence } from "../../lib/format";
import { useScanStore, type KnownFilter } from "../../store/scanStore";
import { ListMessage } from "./FileList";
import { KnownIcon } from "../common/KnownIcon";

/** One part of the scan, as a card and as a piece of the bar on top. */
interface Part {
  id: string;
  title: string;
  /** "3 jogos": what `count` counts, in singular and plural. */
  unit: [string, string];
  /** What the part is, when the title alone is not enough. */
  hint?: string;
  color: string;
  group: SummaryGroup;
  action: { label: string; run: () => void };
}

interface Props {
  /** Bumped when the tree changes, to load again. */
  version: number;
  /** Opens "Jogos e apps" with this filter. */
  onShowKnown: (filter: KnownFilter) => void;
  onShowClean: () => void;
  onShowFolders: () => void;
  /** Shows an entry in the folder view. */
  onOpen: (id: NodeId) => void;
}

/** The whole scan at a glance: games, apps, Windows, the user's files and what can go now. */
export function SummaryPanel({ version, onShowKnown, onShowClean, onShowFolders, onOpen }: Props) {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setError(null);
    getSummary()
      .then((found) => alive && setSummary(found))
      .catch((err: unknown) => alive && setError(String(err)));
    return () => {
      alive = false;
    };
  }, [version]);

  if (error !== null) return <ListMessage error>{sentence(`Não deu para montar o resumo: ${error}`)}</ListMessage>;
  if (summary === null) return <ListMessage>Montando o resumo…</ListMessage>;

  const { total } = summary;
  const all: Part[] = [
    {
      id: "games",
      title: "Jogos",
      unit: ["jogo", "jogos"],
      color: CATEGORY_COLOR.video,
      group: summary.games,
      action: { label: "Ver jogos", run: () => onShowKnown("game") },
    },
    {
      id: "apps",
      title: "Apps",
      unit: ["app", "apps"],
      hint: "Programas e lojas de jogos, sem os jogos e caches que estão dentro deles.",
      color: CATEGORY_COLOR.appData,
      group: summary.apps,
      action: { label: "Ver apps", run: () => onShowKnown("app") },
    },
    {
      id: "system",
      title: "Sistema",
      unit: ["item", "itens"],
      hint: "Partes do Windows que o DiSpace não deixa apagar.",
      color: CATEGORY_COLOR.system,
      group: summary.system,
      action: { label: "Ver sistema", run: () => onShowKnown("system") },
    },
    {
      id: "personal",
      title: "Seus arquivos",
      unit: ["pasta", "pastas"],
      hint: "Sua pasta de usuário (Documentos, Downloads, Vídeos…), sem o AppData dos programas.",
      color: CATEGORY_COLOR.document,
      group: summary.personal,
      action: {
        label: "Abrir pasta",
        run: () => (summary.homeId !== null ? onOpen(summary.homeId) : onShowFolders()),
      },
    },
    {
      id: "other",
      title: "Outros",
      unit: ["item", "itens"],
      hint: "Pastas que o DiSpace não reconheceu. Veja as maiores na visão de pastas.",
      color: CATEGORY_COLOR.other,
      group: { bytes: summary.other, count: 0, top: [] },
      action: { label: "Ver pastas", run: onShowFolders },
    },
  ];
  const parts = all.filter((part) => part.group.bytes > 0);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 flex-col gap-2.5 border-b border-areia px-[18px] py-3.5">
        <div className="flex items-baseline justify-between gap-3">
          <span className="font-display text-xl font-extrabold tracking-[-0.01em]">{formatBytes(total)}</span>
          <span className="text-xs text-argila-suave">em toda a análise</span>
        </div>
        <Bar parts={parts} total={total} />
      </div>

      <div className="min-h-0 flex-1 overflow-auto">
        <Freeable summary={summary} onShowClean={onShowClean} />
        <GrowthCard version={version} onOpen={onOpen} />
        {parts.length === 0 ? (
          <ListMessage>Nada ocupa espaço nesta análise.</ListMessage>
        ) : (
          <ul aria-label="Resumo">
            {parts.map((part) => (
              <PartCard key={part.id} part={part} total={total} onOpen={onOpen} />
            ))}
          </ul>
        )}
        {summary.hardlinks > 0 && (
          <p className="flex gap-2.5 px-[18px] py-4 text-xs leading-relaxed text-argila-suave">
            <Link2 size={14} strokeWidth={2} aria-hidden className="mt-0.5 shrink-0" />
            <span>
              <span className="font-semibold text-argila-media">{formatBytes(summary.hardlinks)} de hardlinks</span>{" "}
              contados uma vez só. São arquivos com mais de um nome (o Windows usa muito, no WinSxS): o espaço é
              ocupado uma vez, mas o Explorer soma de novo em cada nome.
            </span>
          </p>
        )}
      </div>
    </div>
  );
}

/** The parts side by side, as shares of the whole scan. */
function Bar({ parts, total }: { parts: Part[]; total: number }) {
  if (total === 0) return null;
  return (
    <div aria-hidden className="flex h-3 gap-[2px] overflow-hidden rounded-full bg-areia">
      {parts.map((part) => (
        <span
          key={part.id}
          className="h-full first:rounded-l-full last:rounded-r-full"
          style={{ width: `${(part.group.bytes / total) * 100}%`, minWidth: 3, background: part.color }}
        />
      ))}
    </div>
  );
}

/** "Dá para liberar agora": the safe caches, with a shortcut to the "Limpar" tab. */
function Freeable({ summary, onShowClean }: { summary: Summary; onShowClean: () => void }) {
  const { freeable, caution } = summary;
  if (freeable.bytes === 0 && caution.bytes === 0) return null;
  return (
    <section className="m-3.5 flex flex-col gap-2 rounded-[14px] bg-selo-fundo px-4 py-3.5 text-selo-texto">
      <div className="flex items-center gap-2">
        <Sparkles size={16} strokeWidth={2} aria-hidden className="shrink-0" />
        <span className="font-display text-base font-extrabold">
          {freeable.bytes > 0 ? `Dá para liberar ${formatBytes(freeable.bytes)} agora` : "Nenhum cache seguro"}
        </span>
      </div>
      <p className="text-xs">
        {freeable.bytes > 0 &&
          `${formatCount(freeable.count)} ${freeable.count === 1 ? "cache que o programa recria" : "caches que os programas recriam"}. `}
        {caution.bytes > 0 && `Mais ${formatBytes(caution.bytes)} com cuidado.`}
      </p>
      <button type="button" onClick={onShowClean} className="btn btn-primario self-start rounded-xl px-3.5 py-1.5 text-sm">
        Ver o que limpar
      </button>
    </section>
  );
}

/** "O que cresceu": the change since the previous scan of the same place, folder by folder. */
function GrowthCard({ version, onOpen }: { version: number; onOpen: (id: NodeId) => void }) {
  const keepHistory = useScanStore((s) => s.keepHistory);
  const [growth, setGrowth] = useState<Growth | null | undefined>(undefined);
  // Closed at first: the card stays one line until the user asks for the folders.
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    getGrowth()
      .then((found) => alive && setGrowth(found))
      .catch(() => alive && setGrowth(null));
    return () => {
      alive = false;
    };
  }, [version]);

  if (growth === undefined) return null;
  if (growth === null) {
    if (!keepHistory) return null;
    return (
      <p className="mx-[18px] mb-3 mt-1 flex items-start gap-2 text-xs text-argila-suave">
        <History size={14} strokeWidth={2} aria-hidden className="mt-px shrink-0" />
        Primeira análise deste lugar. Nas próximas, o DiSpace mostra aqui o que cresceu desde a última limpeza (ou
        desde hoje, até você limpar algo).
      </p>
    );
  }

  const total = growth.now - growth.before;
  return (
    <section aria-label="O que mudou" className="border-b border-areia px-[18px] pb-3.5 pt-1">
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 font-semibold">
          <History size={15} strokeWidth={2} aria-hidden className="shrink-0 text-argila-media" />
          {growth.since === "cleanup" ? "Desde a última limpeza" : "Desde a primeira análise"}
        </span>
        <span className={`shrink-0 font-mono text-[13px] ${total > 0 ? "text-selo-texto" : "text-argila-media"}`}>
          {formatDelta(total)}
        </span>
      </div>
      <p className="m-0 pl-[23px] text-xs text-argila-suave">
        {formatDateTime(growth.previousAt)}
        {growth.since === "firstScan" && " · vira a data da limpeza quando você limpar algo"}
      </p>
      {growth.changes.length === 0 ? (
        <p className="m-0 mt-1.5 pl-[23px] text-xs text-argila-suave">Nenhuma pasta mudou mais de 64 MB desde então.</p>
      ) : (
        <>
          {open && (
            <ul className="mt-1.5 flex flex-col pl-3">
              {growth.changes.map((change) => (
                <ChangeRow key={change.path} change={change} onOpen={onOpen} />
              ))}
            </ul>
          )}
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
            className="btn ml-[17px] mt-1 rounded-[8px] px-1.5 py-1 text-xs font-semibold text-selo-texto hover:bg-linha-hover"
          >
            {open ? "Mostrar menos" : `Mostrar mais (${formatCount(growth.changes.length)})`}
          </button>
        </>
      )}
    </section>
  );
}

/** One folder that grew or shrank; a click shows it in the folder view (unless it is gone). */
function ChangeRow({ change, onOpen }: { change: Change; onOpen: (id: NodeId) => void }) {
  const delta = change.now - change.before;
  const gone = change.nodeId === null;
  const parent = change.path.includes("\\") ? change.path.slice(0, change.path.lastIndexOf("\\")) : null;
  const detail = gone
    ? `Apagada (tinha ${formatBytes(change.before)})`
    : change.before === 0
      ? "Pasta nova"
      : `${formatBytes(change.before)} → ${formatBytes(change.now)}`;
  const id = change.nodeId;
  return (
    <li>
      <button
        type="button"
        disabled={id === null}
        onClick={() => id !== null && onOpen(id)}
        title={`${change.path}\n${detail}`}
        className="flex w-full items-center gap-2 rounded-[8px] px-1.5 py-1 text-left text-[13px] enabled:hover:bg-linha-hover disabled:cursor-default"
      >
        {change.known !== null ? (
          <KnownIcon badge={change.known} color={CATEGORY_COLOR.appData} size={14} />
        ) : gone ? (
          <FolderX size={14} strokeWidth={2} aria-hidden className="shrink-0 text-argila-suave" />
        ) : (
          <Folder size={14} strokeWidth={2} aria-hidden className="shrink-0 text-argila-media" />
        )}
        <span className="flex min-w-0 flex-1 flex-col">
          <span className={`truncate ${gone ? "text-argila-media" : ""}`}>{change.name}</span>
          {parent !== null && <span className="truncate font-mono text-[11px] text-argila-suave">{parent}</span>}
        </span>
        <span className={`shrink-0 font-mono text-xs ${delta > 0 ? "text-selo-texto" : "text-argila-suave"}`}>
          {formatDelta(delta)}
        </span>
      </button>
    </li>
  );
}

function PartCard({ part, total, onOpen }: { part: Part; total: number; onOpen: (id: NodeId) => void }) {
  const { group } = part;
  const count = group.count > 0 ? `${formatCount(group.count)} ${group.count === 1 ? part.unit[0] : part.unit[1]} · ` : "";
  return (
    <li className="flex flex-col gap-2 border-b border-areia/60 px-[18px] py-3.5">
      <div className="flex items-center justify-between gap-3">
        <span className="flex min-w-0 items-center gap-2 font-semibold">
          <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: part.color }} />
          <span className="truncate">{part.title}</span>
        </span>
        <span className="shrink-0 font-mono text-[13px]">{formatBytes(group.bytes)}</span>
      </div>
      <span className="-mt-1 pl-[18px] text-xs text-argila-suave">
        {count}
        {formatPercent(group.bytes, total)} da análise
      </span>
      {part.hint !== undefined && <p className="pl-[18px] text-xs text-argila-media">{part.hint}</p>}
      {group.top.length > 0 && (
        <ul className="flex flex-col pl-3">
          {group.top.map((item) => (
            <TopItem key={item.nodeId} item={item} color={part.color} onOpen={onOpen} />
          ))}
        </ul>
      )}
      <button
        type="button"
        onClick={part.action.run}
        className="btn flex items-center gap-1 self-start rounded-[8px] px-2 py-1 text-xs font-semibold text-selo-texto hover:bg-linha-hover"
      >
        {part.action.label}
        <ChevronRight size={13} strokeWidth={2.5} aria-hidden />
      </button>
    </li>
  );
}

/** One of the largest entries of a card; a click shows it in the folder view. */
function TopItem({ item, color, onOpen }: { item: SummaryItem; color: string; onOpen: (id: NodeId) => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(item.nodeId)}
        title="Mostrar na visão de pastas"
        className="flex w-full items-center gap-2 rounded-[8px] px-1.5 py-1 text-left text-[13px] hover:bg-linha-hover"
      >
        {item.known !== null ? (
          <KnownIcon badge={item.known} color={color} size={14} />
        ) : (
          <Folder size={14} strokeWidth={2} aria-hidden className="shrink-0" style={{ color }} />
        )}
        <span className="min-w-0 flex-1 truncate">{item.name}</span>
        <span className="shrink-0 font-mono text-xs text-argila-suave">{formatBytes(item.size)}</span>
      </button>
    </li>
  );
}
