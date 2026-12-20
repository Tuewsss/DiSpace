import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Crumb, NodeId } from "../../lib/api";

interface Props {
  crumbs: Crumb[];
  canGoBack: boolean;
  canGoForward: boolean;
  onNavigate: (id: NodeId) => void;
  onBack: () => void;
  onForward: () => void;
  /** Shown after the last step (folder size and file count). */
  summary?: ReactNode;
}

const NAV_BUTTON =
  "btn grid h-8 w-8 shrink-0 place-items-center rounded-[9px] border border-areia-forte bg-papel-claro text-argila hover:border-borda-botao";

/** Back and forward buttons plus the path from the root to the current folder; every step but the last is clickable. */
export function Breadcrumb({ crumbs, canGoBack, canGoForward, onNavigate, onBack, onForward, summary }: Props) {
  return (
    <nav aria-label="Caminho" className="flex min-w-0 items-center gap-3.5 text-sm">
      <div className="flex shrink-0 gap-1.5">
        <button
          type="button"
          onClick={onBack}
          disabled={!canGoBack}
          aria-label="Voltar"
          title="Voltar (Backspace, Alt+← ou botão lateral do mouse)"
          className={NAV_BUTTON}
        >
          <ChevronLeft size={16} strokeWidth={2} aria-hidden />
        </button>
        <button
          type="button"
          onClick={onForward}
          disabled={!canGoForward}
          aria-label="Avançar"
          title="Avançar (Alt+→ ou botão lateral do mouse)"
          className={NAV_BUTTON}
        >
          <ChevronRight size={16} strokeWidth={2} aria-hidden />
        </button>
      </div>
      <ol className="flex min-w-0 items-center gap-2 overflow-hidden">
        {crumbs.map((crumb, i) => {
          const last = i === crumbs.length - 1;
          return (
            <li key={crumb.id} className={`flex min-w-0 items-center gap-2 ${last ? "shrink-0" : ""}`}>
              {i > 0 && (
                <span aria-hidden className="text-argila-suave">
                  ›
                </span>
              )}
              {last ? (
                <span aria-current="page" className="truncate font-semibold text-argila">
                  {crumb.name}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate(crumb.id)}
                  className="truncate rounded-md px-1 text-argila-suave transition-colors hover:bg-areia hover:text-argila"
                >
                  {crumb.name}
                </button>
              )}
            </li>
          );
        })}
      </ol>
      {summary !== undefined && (
        <span className="ml-1.5 shrink-0 font-mono text-xs text-argila-media">{summary}</span>
      )}
    </nav>
  );
}
