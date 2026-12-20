import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";

/** What a hover card shows: a bold title, an optional path in mono and short lines. */
export interface HoverInfo {
  title: string;
  path?: string | null;
  /** Empty entries (`null`, `false`, "") are left out. */
  lines?: (string | null | false | undefined)[];
}

/** Wait before showing, like the system tooltips, so moving across a list does not flash. */
const DELAY_MS = 400;

/**
 * Hover cards for list rows, in the same style as the treemap tooltip (instead of the
 * browser's `title`, which Windows draws in its own black style). Spread `bind(info)` on a
 * row and render `card` once, anywhere in the list.
 */
export function useHoverCard() {
  const [info, setInfo] = useState<HoverInfo | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const pointer = useRef({ x: 0, y: 0 });
  const timer = useRef<number | null>(null);

  // Next to the mouse, flipped to the other side near the window edges.
  const place = useCallback(() => {
    const card = cardRef.current;
    if (card === null) return;
    const { x, y } = pointer.current;
    const left = x + 16 + card.offsetWidth > window.innerWidth ? Math.max(8, x - 12 - card.offsetWidth) : x + 16;
    const top = y + 16 + card.offsetHeight > window.innerHeight ? Math.max(8, y - 12 - card.offsetHeight) : y + 16;
    card.style.transform = `translate(${left}px, ${top}px)`;
  }, []);

  const hide = useCallback(() => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    setInfo(null);
  }, []);

  useEffect(() => {
    if (info !== null) place();
  }, [info, place]);

  // A scroll, a click or leaving the window hides it, as a system tooltip would.
  useEffect(() => {
    window.addEventListener("scroll", hide, true);
    window.addEventListener("mousedown", hide, true);
    window.addEventListener("blur", hide);
    return () => {
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("mousedown", hide, true);
      window.removeEventListener("blur", hide);
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, [hide]);

  const bind = (next: HoverInfo) => ({
    onMouseEnter: (e: MouseEvent) => {
      pointer.current = { x: e.clientX, y: e.clientY };
      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setInfo(next), DELAY_MS);
    },
    onMouseMove: (e: MouseEvent) => {
      pointer.current = { x: e.clientX, y: e.clientY };
      place();
    },
    onMouseLeave: hide,
  });

  const lines = info?.lines?.filter((line): line is string => typeof line === "string" && line !== "") ?? [];
  const card = (
    <div
      ref={cardRef}
      aria-hidden
      className={`pointer-events-none fixed left-0 top-0 z-50 flex max-w-xs flex-col gap-1 rounded-xl bg-dica-fundo px-3.5 py-3 text-sm text-creme-logo shadow-flutuante ${
        info === null ? "invisible" : ""
      }`}
    >
      {info !== null && (
        <>
          <span className="break-words font-semibold">{info.title}</span>
          {info.path != null && <span className="break-all font-mono text-xs text-creme-logo/75">{info.path}</span>}
          {lines.map((line, i) => (
            <span key={i} className="text-xs text-creme-logo/75">
              {line}
            </span>
          ))}
        </>
      )}
    </div>
  );

  return { bind, card };
}
