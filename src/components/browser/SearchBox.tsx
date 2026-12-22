import { useEffect, useRef } from "react";
import { Search, X } from "lucide-react";
import { useT } from "../../i18n";
import { useScanStore } from "../../store/scanStore";

/**
 * The name search, at the end of the path row: a quiet magnifier that opens into a field
 * (also with Ctrl+F). While open, the side panel shows the results; Esc or × closes it.
 */
export function SearchBox() {
  const m = useT().search;
  const search = useScanStore((s) => s.search);
  const setSearch = useScanStore((s) => s.setSearch);
  const input = useRef<HTMLInputElement>(null);
  const open = search !== null;

  // Focus when it opens, also when Ctrl+F asks again while it is open.
  useEffect(() => {
    const focus = () => input.current?.select();
    if (open) focus();
    window.addEventListener("dispace:focus-search", focus);
    return () => window.removeEventListener("dispace:focus-search", focus);
  }, [open]);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setSearch("")}
        title={m.openTitle}
        aria-label={m.open}
        className="btn grid h-8 w-8 shrink-0 place-items-center rounded-[9px] text-argila-media hover:bg-areia"
      >
        <Search size={16} strokeWidth={2} aria-hidden />
      </button>
    );
  }

  return (
    <div className="flex h-8 w-[260px] shrink-0 items-center gap-2 rounded-[10px] border border-areia-borda bg-papel-claro px-2.5 focus-within:border-destaque">
      <Search size={15} strokeWidth={2} aria-hidden className="shrink-0 text-argila-suave" />
      <input
        ref={input}
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            setSearch(null);
          }
        }}
        placeholder={m.placeholder}
        aria-label={m.input}
        spellCheck={false}
        className="min-w-0 flex-1 bg-transparent text-sm text-argila outline-none placeholder:text-argila-suave [&::-webkit-search-cancel-button]:hidden"
      />
      <button
        type="button"
        onClick={() => setSearch(null)}
        title={m.closeTitle}
        aria-label={m.close}
        className="btn grid h-6 w-6 shrink-0 place-items-center rounded-md text-argila-suave hover:bg-areia"
      >
        <X size={14} strokeWidth={2} aria-hidden />
      </button>
    </div>
  );
}
