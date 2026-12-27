import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { ArrowLeft } from "lucide-react";
import { Logo } from "./Logo";
import { DISK_CAPACITY_GB, DISK_LABEL, MOCK_ROOT, formatGb, nodeAt, type Category, type MockNode } from "../lib/mockDisk";
import { squarify } from "../lib/squarify";
import { tr } from "../lib/i18n";

const CATEGORY_CLASS: Record<Category, string> = {
  video: "bg-cat-video",
  appData: "bg-cat-app-data",
  appDataLight: "bg-cat-app-data-claro",
  system: "bg-cat-system",
  document: "bg-cat-document",
  image: "bg-cat-image",
  archive: "bg-cat-archive",
  other: "bg-cat-other",
};

type Direction = "intro" | "in" | "out";

interface View {
  path: string[];
  dir: Direction;
  /** For "out": the child of `path` the user came back from, to zoom out of its block. */
  from?: string;
  /** Changes on every navigation, so the layer remounts and its animation plays again. */
  step: number;
}

interface Placed {
  node: MockNode;
  /** Position and size in % of the map. */
  left: number;
  top: number;
  width: number;
  height: number;
  /** Size in px, to decide which labels fit. */
  pxW: number;
  pxH: number;
}

interface Size {
  w: number;
  h: number;
}

function place(node: MockNode, size: Size): Placed[] {
  const children = node.children ?? [];
  const rects = squarify(
    children.map((c) => c.size),
    { x: 0, y: 0, w: size.w, h: size.h },
  );
  return children.map((child, i) => {
    const r = rects[i];
    return {
      node: child,
      left: (r.x / size.w) * 100,
      top: (r.y / size.h) * 100,
      width: (r.w / size.w) * 100,
      height: (r.h / size.h) * 100,
      pxW: r.w,
      pxH: r.h,
    };
  });
}

function canOpen(node: MockNode): boolean {
  return node.kind === "folder" && (node.children?.length ?? 0) > 0;
}

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const DEFAULT_HINT = tr(
  "Toque ou clique numa pasta para entrar. Os dados são de exemplo.",
  "Tap or click a folder to open it. The data is just an example.",
);

function Layer({
  view,
  size,
  role,
  onOpen,
  onHover,
  onLeaveEnd,
}: {
  view: View;
  size: Size;
  role: "current" | "leaving";
  onOpen?: (node: MockNode, event: MouseEvent<HTMLButtonElement>) => void;
  onHover?: (node: MockNode | null) => void;
  onLeaveEnd?: () => void;
}) {
  const placed = useMemo(() => place(nodeAt(view.path), size), [view.path, size]);
  const leaving = role === "leaving";

  return (
    <div
      data-layer={role}
      data-dir={leaving ? undefined : view.dir}
      data-leave={leaving ? view.dir : undefined}
      className={`mock-layer ${leaving ? "pointer-events-none" : ""}`}
      aria-hidden={leaving || undefined}
      onAnimationEnd={(e) => {
        if (leaving && e.target === e.currentTarget) onLeaveEnd?.();
      }}
    >
      {placed.map((p, i) => {
        const opens = canOpen(p.node);
        const showName = p.pxW >= 56 && p.pxH >= 34;
        const showSize = showName && p.pxH >= 54;
        const size = formatGb(p.node.size);
        return (
          <button
            key={p.node.name}
            type="button"
            tabIndex={leaving ? -1 : 0}
            aria-label={`${p.node.name} ${size}, ${p.node.kind === "folder" ? tr("pasta", "folder") : tr("arquivo", "file")}`}
            className={`mock-block absolute overflow-hidden rounded-xl border-[3px] border-papel-claro p-2.5 text-left leading-[1.3] font-semibold text-argila [overflow-wrap:anywhere] focus-visible:outline-none sm:p-3 ${CATEGORY_CLASS[p.node.category]} ${opens ? "cursor-pointer" : "cursor-default"}`}
            style={
              {
                left: `${p.left}%`,
                top: `${p.top}%`,
                width: `${p.width}%`,
                height: `${p.height}%`,
                "--i": i,
              } as CSSProperties
            }
            onClick={(e) => onOpen?.(p.node, e)}
            onPointerEnter={() => onHover?.(p.node)}
            onPointerLeave={() => onHover?.(null)}
            onFocus={() => onHover?.(p.node)}
            onBlur={() => onHover?.(null)}
          >
            {showName && (
              <span className="mock-label block">
                {p.node.name}{" "}
                {showSize && <span className="block font-mono font-medium">{size}</span>}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/**
 * The result screen redrawn in HTML, as a toy: a made-up C: drive the visitor can click through,
 * with the same zoom the app does. Nothing here reads a real disk.
 */
export function AppMockup() {
  const mapRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Size>({ w: 520, h: 330 });
  const [view, setView] = useState<View>({ path: [], dir: "intro", step: 0 });
  const [leaving, setLeaving] = useState<View | null>(null);
  const [hovered, setHovered] = useState<MockNode | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const focusAfterNav = useRef(false);

  // The layout depends on the map's real proportions, so it follows the card's size.
  useLayoutEffect(() => {
    const el = mapRef.current;
    if (!el) return;
    const update = () => {
      // Layout size, not getBoundingClientRect: the card may be mid-animation (scaled).
      const width = el.offsetWidth;
      const height = el.offsetHeight;
      if (width > 0 && height > 0) {
        setSize((old) => (Math.abs(old.w - width) < 1 && Math.abs(old.h - height) < 1 ? old : { w: width, h: height }));
      }
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // After a keyboard navigation, focus moves to the first block of the new level.
  useEffect(() => {
    if (!focusAfterNav.current) return;
    focusAfterNav.current = false;
    mapRef.current?.querySelector<HTMLButtonElement>('[data-layer="current"] button')?.focus();
  }, [view.step]);

  const current = nodeAt(view.path);

  function navigate(path: string[], event?: MouseEvent<HTMLButtonElement>) {
    const goingIn = path.length > view.path.length;
    const next: View = {
      path,
      dir: goingIn ? "in" : "out",
      from: goingIn ? undefined : view.path[path.length],
      step: view.step + 1,
    };
    setLeaving(prefersReducedMotion() ? null : view);
    setView(next);
    setHovered(null);
    setNotice(null);
    const target = nodeAt(path);
    setAnnouncement(
      `${path.length ? target.name : tr("Visão geral", "Overview")}: ${target.children?.length ?? 0} ${tr("itens", "items")}.`,
    );
    // detail is 0 when the click came from the keyboard (Enter or Space).
    focusAfterNav.current = event ? event.detail === 0 : rootRef.current?.contains(document.activeElement) === true;
  }

  function open(node: MockNode, event: MouseEvent<HTMLButtonElement>) {
    if (canOpen(node)) {
      navigate([...view.path, node.name], event);
      return;
    }
    const message =
      node.kind === "file"
        ? tr(
            `${node.name} é um arquivo. No app, o botão direito traz Abrir no Explorer e Mover para a lixeira.`,
            `${node.name} is a file. In the app, right-clicking gives you Open in Explorer and Move to Recycle Bin.`,
          )
        : tr(
            `${node.name} fica fechada nesta prévia. No DiSpace de verdade dá para descer até o último arquivo.`,
            `${node.name} stays closed in this preview. In the real DiSpace you can go all the way down to the last file.`,
          );
    setNotice(message);
    setAnnouncement(message);
  }

  // Zoom origin: the block of the deeper level inside the shallower one, in % of the map.
  const origin = useMemo(() => {
    if (view.dir === "intro") return null;
    const shallow = view.dir === "in" ? view.path.slice(0, -1) : view.path;
    const deepName = view.dir === "in" ? view.path[view.path.length - 1] : view.from;
    return place(nodeAt(shallow), size).find((p) => p.node.name === deepName) ?? null;
  }, [view, size]);

  const zoomVars = origin
    ? ({
        "--ox": `${origin.left}%`,
        "--oy": `${origin.top}%`,
        "--sx": origin.width / 100,
        "--sy": origin.height / 100,
        "--isx": 100 / origin.width,
        "--isy": 100 / origin.height,
        "--nox": `${-origin.left}%`,
        "--noy": `${-origin.top}%`,
      } as CSSProperties)
    : undefined;

  const status = (() => {
    if (hovered) {
      const pct = Math.round((hovered.size / current.size) * 100);
      const where = view.path.length ? current.name : `${DISK_LABEL}\\`;
      const action = canOpen(hovered)
        ? tr("clique para abrir", "click to open")
        : hovered.kind === "file"
          ? tr("arquivo", "file")
          : tr("pasta", "folder");
      return (
        <>
          <b className="font-semibold text-argila">{hovered.name}</b> · <span className="font-mono">{formatGb(hovered.size)}</span>{" "}
          · {pct < 1 ? "<1" : pct}% {tr("de", "of")} {where} · {action}
        </>
      );
    }
    return notice ?? DEFAULT_HINT;
  })();

  const crumbs = [{ label: `${DISK_LABEL}\\`, path: [] as string[] }].concat(
    view.path.map((name, i) => ({ label: name, path: view.path.slice(0, i + 1) })),
  );

  return (
    <div
      ref={rootRef}
      data-neve
      role="group"
      aria-label={tr("Prévia interativa do DiSpace, com um disco C: de exemplo", "Interactive preview of DiSpace, with an example C: drive")}
      className="w-full min-w-0 rounded-[22px] border border-areia-borda bg-papel-claro p-3 shadow-flutuante sm:p-4"
    >
      <div className="flex items-center justify-between gap-3 px-1.5 pt-1 pb-3.5" aria-hidden="true">
        <div className="flex min-w-0 items-center gap-2">
          <Logo width={22} />
          <span className="font-display text-[15px] font-bold max-[379px]:hidden">DiSpace</span>
          <span className="rounded-lg bg-pilula px-2.5 py-1 font-mono text-xs whitespace-nowrap">
            {DISK_LABEL} {DISK_CAPACITY_GB} GB
          </span>
        </div>
        <span className="mock-selo rounded-lg bg-selo-fundo px-2.5 py-1 font-mono text-xs text-selo-texto">{tr("Concluído", "Done")}</span>
      </div>

      <div className="flex min-h-9 items-center justify-between gap-2 px-1.5 pb-2.5">
        <nav aria-label={tr("Caminho na prévia", "Path in the preview")} className="min-w-0 text-[13px] text-argila-suave">
          <ol className="m-0 flex list-none flex-wrap items-center gap-x-1 p-0">
            {crumbs.map((crumb, i) => {
              const last = i === crumbs.length - 1;
              return (
                <li key={crumb.label + i} className="flex items-center gap-x-1">
                  {i > 0 && <span aria-hidden="true">›</span>}
                  {last && view.path.length > 0 ? (
                    <b className="text-argila" aria-current="location">
                      {crumb.label}
                    </b>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => navigate(crumb.path, e)}
                      disabled={last}
                      className="min-h-6 min-w-6 cursor-pointer rounded px-0.5 text-argila-suave hover:text-destaque-texto hover:underline disabled:cursor-default disabled:no-underline disabled:hover:text-argila-suave"
                    >
                      {crumb.label}
                    </button>
                  )}
                </li>
              );
            })}
            {view.path.length === 0 && (
              <li className="flex items-center gap-x-1">
                <span aria-hidden="true">›</span>
                <b className="text-argila">{tr("Visão geral", "Overview")}</b>
              </li>
            )}
          </ol>
        </nav>
        {view.path.length > 0 && (
          <button
            type="button"
            onClick={(e) => navigate(view.path.slice(0, -1), e)}
            className="mock-voltar inline-flex flex-none cursor-pointer items-center gap-1 rounded-lg bg-pilula px-2.5 py-1 text-xs font-semibold text-argila hover:bg-areia-forte"
          >
            <ArrowLeft size={14} strokeWidth={2.25} aria-hidden="true" />
            {tr("Voltar", "Back")}
          </button>
        )}
      </div>

      <div
        ref={mapRef}
        className="relative h-[260px] overflow-hidden rounded-[14px] text-[13px] sm:h-[330px]"
        style={zoomVars}
      >
        {leaving && (
          <Layer key={`leave-${leaving.step}`} view={{ ...view, path: leaving.path }} size={size} role="leaving" onLeaveEnd={() => setLeaving(null)} />
        )}
        <Layer key={view.step} view={view} size={size} role="current" onOpen={open} onHover={setHovered} />
      </div>

      <p className="m-0 min-h-[2.6em] px-1.5 pt-3 text-xs leading-snug text-argila-suave" aria-hidden="true">
        {status}
      </p>
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
      <span className="sr-only">
        {tr(
          `Disco de exemplo com ${formatGb(MOCK_ROOT.size)} usados de ${DISK_CAPACITY_GB} GB.`,
          `Example drive with ${formatGb(MOCK_ROOT.size)} used out of ${DISK_CAPACITY_GB} GB.`,
        )}
      </span>
    </div>
  );
}
