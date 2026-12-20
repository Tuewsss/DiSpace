import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { getKnownItems, type KnownEntry, type NodeId } from "../../lib/api";
import { CATEGORY_COLOR } from "../../lib/colors";
import { formatBytes, formatCount, sentence } from "../../lib/format";
import { useScanStore } from "../../store/scanStore";
import { ListMessage, ListRow } from "./FileList";
import { useHoverCard } from "../common/HoverCard";
import { KnownIcon } from "../common/KnownIcon";

const COLOR = CATEGORY_COLOR.archive;

/** "C:\Users\ana\AppData\Local\Temp" → "AppData\Local\Temp". */
function shortPath(path: string): string {
  return path.replace(/^[a-z]:\\users\\[^\\]+\\/i, "");
}

interface Props {
  /** Bumped when the tree changes, to load again. */
  version: number;
}

/**
 * Recognized caches that can be emptied: the safe ones come checked, the ones that need care
 * come apart and unchecked. Their contents go to the Recycle Bin; the folders stay.
 */
export function CleanList({ version }: Props) {
  const clean = useScanStore((s) => s.clean);
  const notify = useScanStore((s) => s.notify);
  const [items, setItems] = useState<KnownEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<NodeId>>(new Set());
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const hover = useHoverCard();

  useEffect(() => {
    let alive = true;
    setError(null);
    getKnownItems("cache")
      .then((list) => {
        if (!alive) return;
        const shown = list.filter((entry) => entry.safety !== "keep" && entry.size > 0);
        setItems(shown);
        setSelected(new Set(shown.filter((entry) => entry.safety === "safe").map((entry) => entry.nodeId)));
      })
      .catch((err: unknown) => alive && setError(String(err)));
    return () => {
      alive = false;
    };
  }, [version]);

  if (error !== null) {
    return <ListMessage error>{sentence(`Não deu para listar o que dá para limpar: ${error}`)}</ListMessage>;
  }
  if (items === null) return <ListMessage>Procurando o que dá para limpar…</ListMessage>;

  const chosen = items.filter((entry) => selected.has(entry.nodeId));
  const total = chosen.reduce((sum, entry) => sum + entry.size, 0);
  const everything = items.reduce((sum, entry) => sum + entry.size, 0);
  const safe = items.filter((entry) => entry.safety === "safe");
  const careful = items.filter((entry) => entry.safety === "caution");

  const toggle = (id: NodeId) => {
    setConfirming(false);
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const run = async () => {
    setBusy(true);
    setResult(null);
    try {
      const outcome = await clean(chosen.map((entry) => entry.nodeId));
      const left = outcome.left > 0 ? ` ${formatCount(outcome.left)} itens em uso ficaram.` : "";
      const message = `${formatBytes(outcome.freedBytes)} movidos para a lixeira.${left}`;
      setResult(message);
      notify(message);
    } catch (err) {
      setResult(sentence(`Não deu para limpar: ${String(err)}`));
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };

  const row = (entry: KnownEntry) => {
    const checked = selected.has(entry.nodeId);
    return (
      <li key={entry.nodeId} {...hover.bind({ title: entry.name, path: entry.path, lines: [entry.note] })}>
        {/* `relative` keeps the hidden checkbox (absolute) inside the row: without it, it sits
            relative to the page, stretches it and scrolls the whole window when focused. */}
        <label className="relative flex cursor-pointer items-center border-b border-areia/60 hover:bg-linha-hover">
          <input
            type="checkbox"
            checked={checked}
            onChange={() => toggle(entry.nodeId)}
            className="peer sr-only"
            aria-label={entry.name}
          />
          <span
            aria-hidden
            className={`ml-[18px] grid h-4 w-4 shrink-0 place-items-center rounded-[5px] border peer-focus-visible:ring-2 peer-focus-visible:ring-selo-texto ${
              checked ? "border-selo-texto bg-selo-texto text-papel-claro" : "border-areia-borda bg-papel-claro"
            }`}
          >
            {checked && <Check size={12} strokeWidth={3} />}
          </span>
          <div className="min-w-0 flex-1 [&>div]:border-b-0 [&>div]:pl-3">
            <ListRow
              name={entry.name}
              size={entry.size}
              whole={everything}
              color={COLOR}
              icon={<KnownIcon badge={entry} color={COLOR} />}
              subtitle={<span className="font-mono">{shortPath(entry.path)}</span>}
            />
          </div>
        </label>
      </li>
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {hover.card}
      <div className="flex shrink-0 flex-col gap-1 border-b border-areia px-[18px] py-3.5">
        <span className="font-display text-xl font-extrabold tracking-[-0.01em]">
          {total > 0 ? `Dá para liberar ${formatBytes(total)}` : "Nada selecionado"}
        </span>
        <span className="text-xs text-argila-suave">
          Caches que os programas recriam. Tudo vai para a Lixeira; o espaço sai de vez quando você esvazia a
          Lixeira do Windows.
        </span>
      </div>

      {items.length === 0 ? (
        <ListMessage>Nenhum cache reconhecido nesta análise.</ListMessage>
      ) : (
        <ul className="min-h-0 flex-1 overflow-auto" aria-label="O que dá para limpar">
          {safe.length > 0 && <SectionTitle>Pode limpar</SectionTitle>}
          {safe.map(row)}
          {careful.length > 0 && <SectionTitle>Com cuidado (leia a dica antes)</SectionTitle>}
          {careful.map(row)}
        </ul>
      )}

      <div className="flex shrink-0 flex-col gap-2 border-t border-areia px-[18px] py-3">
        {result !== null && (
          <p role="status" className="text-sm text-argila-media">
            {result}
          </p>
        )}
        {confirming ? (
          <div className="flex flex-col gap-2">
            <p className="text-sm">
              Mover o conteúdo de {formatCount(chosen.length)} {chosen.length === 1 ? "pasta" : "pastas"} (
              {formatBytes(total)}) para a lixeira?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirming(false)}
                disabled={busy}
                className="btn btn-secundario rounded-xl px-4 py-2 text-sm"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void run()}
                disabled={busy}
                className="btn btn-primario rounded-xl px-4 py-2 text-sm"
              >
                {busy ? "Limpando…" : "Limpar"}
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            disabled={chosen.length === 0 || busy}
            className="btn btn-primario rounded-xl px-4 py-2.5 text-sm"
          >
            Limpar selecionados
          </button>
        )}
      </div>
    </div>
  );
}

function SectionTitle({ children }: { children: string }) {
  return (
    <li className="bg-papel px-[18px] py-2 text-xs font-semibold text-argila-suave" role="presentation">
      {children}
    </li>
  );
}
