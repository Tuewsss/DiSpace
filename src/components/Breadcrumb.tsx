import type { Crumb, NodeId } from "../lib/api";

interface Props {
  crumbs: Crumb[];
  canGoBack: boolean;
  onNavigate: (id: NodeId) => void;
  onBack: () => void;
}

/** Path from the root to the current folder; every step but the last is clickable. */
export function Breadcrumb({ crumbs, canGoBack, onNavigate, onBack }: Props) {
  return (
    <nav className="flex items-center gap-3 text-sm">
      <button
        type="button"
        onClick={onBack}
        disabled={!canGoBack}
        title="Voltar (Backspace ou Alt+←)"
        className="shrink-0 rounded border border-slate-700 px-2 py-0.5 hover:bg-slate-800 disabled:opacity-40"
      >
        ← Voltar
      </button>
      <ol className="flex min-w-0 flex-wrap items-center gap-1">
        {crumbs.map((crumb, i) => {
          const last = i === crumbs.length - 1;
          // The root holds the scanned path ("C:\"); drop the trailing separator.
          const name = i === 0 ? crumb.name.replace(/[\\/]+$/, "") || crumb.name : crumb.name;
          return (
            <li key={crumb.id} className="flex min-w-0 items-center gap-1">
              {i > 0 && <span className="text-slate-600">›</span>}
              {last ? (
                <span className="truncate font-medium text-slate-100">{name}</span>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate(crumb.id)}
                  className="truncate rounded px-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                >
                  {name}
                </button>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
