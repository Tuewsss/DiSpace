import { useEffect, useMemo, useRef, useState, type MouseEvent, type RefObject } from "react";
import {
  hierarchy,
  treemap,
  treemapSquarify,
  type HierarchyRectangularNode,
} from "d3-hierarchy";
import type { NodeId, TreemapNode } from "../../lib/api";
import { CATEGORY_COLOR, CATEGORY_LABEL, MERGED_COLOR, resolveColor } from "../../lib/colors";
import { formatBytes, formatCount, formatPercent, joinPath } from "../../lib/format";
import { canEnter } from "../../store/scanStore";
import { useThemeStore } from "../../store/themeStore";
import { badgeHint } from "../common/KnownTag";

type Block = HierarchyRectangularNode<TreemapNode>;

// Canvas colors come from the design tokens (resolved once per theme, the canvas ignores CSS variables).
const SURFACE = "--papel-claro";
const INK = "--treemap-tinta";
const TINT = "--treemap-netos";
const SELECTED = "--treemap-selecionado";
const HOVER = "--treemap-hover";
const NAME_FONT = '600 13px "Instrument Sans", system-ui, sans-serif';
const SIZE_FONT = '500 12px "JetBrains Mono", ui-monospace, monospace';
/** Height of the label strip on top of a folder that shows its children. */
const HEADER = 28;
/** Space between a folder frame and the children drawn inside it. */
const FRAME_PAD = 6;
/** Surface gap between first-level blocks, and between the children inside a frame. */
const GAP = 3;
const INNER_GAP = 4;
/** Corner radius of first-level blocks and of the blocks inside them. */
const RADIUS = 12;
const INNER_RADIUS = 9;
/** Grandchildren are drawn this much closer to the surface color (a lighter tone). */
const INNER_TINT = 0.35;

/** "outros (N itens)" for a merged block, the recognized name or the name otherwise. */
export function blockLabel(node: TreemapNode): string {
  if (node.id !== null) return node.known?.name ?? node.name;
  return `outros (${formatCount(node.mergedCount)} ${node.mergedCount === 1 ? "item" : "itens"})`;
}

function blockColor(node: TreemapNode): string {
  return node.id === null || node.kind === "skipped" ? MERGED_COLOR : CATEGORY_COLOR[node.category];
}

/** A first-level folder drawn as a frame with its children inside. */
function isFrame(b: Block): boolean {
  return b.depth === 1 && b.children !== undefined;
}

function hasHeader(b: Block): boolean {
  return isFrame(b) && b.x1 - b.x0 > 60 && b.y1 - b.y0 > HEADER + 24;
}

/** Squarified layout; returns every block but the root, parents before children. */
function computeLayout(data: TreemapNode, width: number, height: number): Block[] {
  if (data.size <= 0 || width < 1 || height < 1) return [];
  const root = hierarchy(data, (d) => (d.children.length > 0 ? d.children : null))
    .sum((d) => (d.children.length > 0 ? 0 : d.size))
    .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
  const frame = (b: Block) => (isFrame(b) ? FRAME_PAD : 0);
  return treemap<TreemapNode>()
    .tile(treemapSquarify)
    .size([width, height])
    .round(true)
    .paddingInner((b) => (b.depth === 0 ? GAP : INNER_GAP))
    .paddingTop((b) => (hasHeader(b) ? HEADER : frame(b)))
    .paddingRight(frame)
    .paddingBottom(frame)
    .paddingLeft(frame)(root)
    .descendants()
    .slice(1);
}

/** Rounded rectangle path of a block, the radius shrunk to fit small blocks. */
function traceBlock(ctx: CanvasRenderingContext2D, b: Block, inset = 0) {
  const w = b.x1 - b.x0 - inset * 2;
  const h = b.y1 - b.y0 - inset * 2;
  const r = Math.max(0, Math.min((b.depth > 1 ? INNER_RADIUS : RADIUS) - inset, w / 2, h / 2));
  ctx.beginPath();
  ctx.roundRect(b.x0 + inset, b.y0 + inset, w, h, r);
}

/** Cuts `text` with "…" so it fits in `maxWidth` pixels. */
function fit(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string | null {
  if (maxWidth <= 8) return null;
  if (ctx.measureText(text).width <= maxWidth) return text;
  let lo = 0;
  let hi = text.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (ctx.measureText(`${text.slice(0, mid)}…`).width <= maxWidth) lo = mid;
    else hi = mid - 1;
  }
  return lo === 0 ? null : `${text.slice(0, lo)}…`;
}

/** Draws `text` cut to `maxWidth`; returns the width drawn (0 when nothing fit). */
function drawText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number): number {
  const shown = fit(ctx, text, maxWidth);
  if (shown === null) return 0;
  ctx.fillText(shown, x, y);
  return ctx.measureText(shown).width;
}

/**
 * Name and size of a block. `inline` puts them on one line ("AppData 61,0 GB"), otherwise
 * the size goes below the name when there is room. The size is dropped before the name.
 */
function drawLabel(ctx: CanvasRenderingContext2D, b: Block, x: number, y: number, maxWidth: number, maxHeight: number, inline: boolean) {
  ctx.font = NAME_FONT;
  const nameWidth = drawText(ctx, blockLabel(b.data), x, y, maxWidth);
  if (nameWidth === 0 || nameWidth >= maxWidth - 2) return;
  ctx.font = SIZE_FONT;
  const size = formatBytes(b.data.size);
  if (inline) {
    const left = maxWidth - nameWidth - 6;
    if (ctx.measureText(size).width <= left) ctx.fillText(size, x + nameWidth + 6, y + 1);
  } else if (maxHeight >= 36) {
    drawText(ctx, size, x, y + 18, maxWidth);
  }
}

function drawBase(ctx: CanvasRenderingContext2D, blocks: Block[], width: number, height: number) {
  const ink = resolveColor(INK);
  const surface = resolveColor(SURFACE);
  const tint = resolveColor(TINT);
  ctx.fillStyle = surface;
  ctx.fillRect(0, 0, width, height);
  ctx.textBaseline = "top";
  for (const b of blocks) {
    const w = b.x1 - b.x0;
    const h = b.y1 - b.y0;
    if (w < 1 || h < 1) continue;
    traceBlock(ctx, b);
    ctx.fillStyle = resolveColor(blockColor(b.data));
    ctx.fill();
    if (b.depth > 1) {
      // Grandchildren are drawn a step apart from the frame that holds them (lighter, or deeper in the dark theme).
      ctx.globalAlpha = INNER_TINT;
      ctx.fillStyle = tint;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = ink;
    if (isFrame(b)) {
      if (hasHeader(b)) drawLabel(ctx, b, b.x0 + 10, b.y0 + 9, w - 20, HEADER, true);
    } else if (b.depth === 1) {
      if (w > 44 && h > 30) drawLabel(ctx, b, b.x0 + 12, b.y0 + 12, w - 24, h - 20, false);
    } else if (w > 40 && h > 26) {
      drawLabel(ctx, b, b.x0 + 8, b.y0 + 8, w - 16, h - 12, false);
    }
  }
}

/** Inner ring of `width` px around a block (a filled block when it is too small for a ring). */
function strokeBlock(ctx: CanvasRenderingContext2D, b: Block, color: string, width: number) {
  const w = b.x1 - b.x0;
  const h = b.y1 - b.y0;
  if (w < width * 3 || h < width * 3) {
    ctx.fillStyle = color;
    ctx.fillRect(b.x0, b.y0, Math.max(w, 1), Math.max(h, 1));
    return;
  }
  traceBlock(ctx, b, width / 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

/** Deepest block under the point (children come after their parents in `blocks`). */
function hitTest(blocks: Block[], x: number, y: number): Block | null {
  for (let i = blocks.length - 1; i >= 0; i--) {
    const b = blocks[i];
    if (x >= b.x0 && x < b.x1 && y >= b.y0 && y < b.y1) return b;
  }
  return null;
}

/** The first-level block that contains `b` (itself when it is first-level). */
export function topBlock(b: Block): Block {
  let top = b;
  while (top.depth > 1 && top.parent !== null) top = top.parent;
  return top;
}

/** Full path of a block, or `null` for merged blocks. */
function blockPath(b: Block, basePath: string): string | null {
  if (b.data.id === null) return null;
  const names: string[] = [];
  for (let n: Block | null = b; n !== null && n.depth > 0; n = n.parent) names.unshift(n.data.name);
  return names.reduce(joinPath, basePath);
}

/** Pixel size of an element, kept up to date with a ResizeObserver. */
function useSize(ref: RefObject<HTMLElement | null>): { width: number; height: number } {
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const el = ref.current;
    if (el === null) return;
    const observer = new ResizeObserver(([entry]) => {
      const width = Math.floor(entry.contentRect.width);
      const height = Math.floor(entry.contentRect.height);
      setSize((s) => (s.width === width && s.height === height ? s : { width, height }));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

/** Sets the canvas buffer to the device pixel ratio and returns a context in CSS pixels. */
function prepare(canvas: HTMLCanvasElement | null, width: number, height: number) {
  if (canvas === null) return null;
  const dpr = window.devicePixelRatio || 1;
  const w = Math.round(width * dpr);
  const h = Math.round(height * dpr);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext("2d");
  ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

interface Props {
  data: TreemapNode;
  /** Full path of `data`, to build the paths shown in the tooltip. */
  basePath: string;
  selectedId: NodeId | null;
  /** Click on a block; `top` is the first-level block that contains it. */
  onActivate: (block: TreemapNode, top: TreemapNode) => void;
  /** Right click on a block that is a real item (not "outros"). */
  onContextMenu: (block: TreemapNode, e: MouseEvent) => void;
  /** The first-level item under the mouse changed (`null`: none, or "outros"). */
  onHover?: (id: NodeId | null) => void;
}

/** Canvas treemap: first-level children as blocks, grandchildren inside them. */
export function Treemap({ data, basePath, selectedId, onActivate, onContextMenu, onHover }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const baseRef = useRef<HTMLCanvasElement | null>(null);
  const overlayRef = useRef<HTMLCanvasElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const { width, height } = useSize(containerRef);
  const [hovered, setHovered] = useState<Block | null>(null);
  const theme = useThemeStore((s) => s.theme); // redraw with the new colors when it changes

  const blocks = useMemo(() => {
    const started = performance.now();
    const result = computeLayout(data, width, height);
    if (import.meta.env.DEV) {
      console.debug(`treemap: layout de ${result.length} blocos em ${(performance.now() - started).toFixed(1)} ms`);
    }
    return result;
  }, [data, width, height]);

  // A new layout invalidates the hovered block (it belongs to the old one).
  useEffect(() => setHovered(null), [blocks]);

  const onHoverRef = useRef(onHover);
  onHoverRef.current = onHover;
  const hoveredTopId = hovered === null ? null : topBlock(hovered).data.id;
  useEffect(() => onHoverRef.current?.(hoveredTopId), [hoveredTopId]);

  // The canvas does not redraw by itself when the bundled fonts finish loading.
  const [fontsReady, setFontsReady] = useState(false);
  useEffect(() => {
    if (fontsReady) return;
    let alive = true;
    void Promise.all([document.fonts.load(NAME_FONT), document.fonts.load(SIZE_FONT)]).then(() => {
      if (alive) setFontsReady(true);
    });
    return () => {
      alive = false;
    };
  }, [fontsReady]);

  useEffect(() => {
    const started = performance.now();
    const ctx = prepare(baseRef.current, width, height);
    if (ctx === null) return;
    drawBase(ctx, blocks, width, height);
    if (import.meta.env.DEV) {
      console.debug(`treemap: desenho em ${(performance.now() - started).toFixed(1)} ms`);
    }
  }, [blocks, width, height, fontsReady, theme]);

  // Hover and selection live on their own canvas: redrawing them costs one or two rectangles.
  useEffect(() => {
    const ctx = prepare(overlayRef.current, width, height);
    if (ctx === null) return;
    ctx.clearRect(0, 0, width, height);
    const selected = selectedId === null ? undefined : blocks.find((b) => b.data.id === selectedId);
    if (selected !== undefined) strokeBlock(ctx, selected, resolveColor(SELECTED), 3);
    if (hovered !== null) {
      if (hovered.depth > 1) strokeBlock(ctx, topBlock(hovered), resolveColor(HOVER), 1);
      strokeBlock(ctx, hovered, resolveColor(HOVER), 3);
    }
  }, [blocks, hovered, selectedId, width, height, theme]);

  // Mouse moves are handled once per animation frame; React re-renders only when the
  // hovered block changes, and the tooltip follows the mouse by direct style updates.
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const frame = useRef<number | null>(null);
  const hoveredRef = useRef<Block | null>(null);
  hoveredRef.current = hovered;

  useEffect(
    () => () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    },
    [],
  );

  const onMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    pointer.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    if (frame.current !== null) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = null;
      const p = pointer.current;
      if (p === null) return;
      const hit = hitTest(blocks, p.x, p.y);
      if (hit !== hoveredRef.current) setHovered(hit);
      const container = containerRef.current;
      if (container !== null) {
        const target = hit === null ? null : topBlock(hit).data;
        const clickable = target !== null && (target.id === null || canEnter(target));
        container.style.cursor = clickable ? "pointer" : "default";
      }
      const tip = tooltipRef.current;
      if (tip !== null) {
        // Keep the tooltip inside the treemap: flip it to the left/top near the edges.
        const flipX = p.x + 16 + tip.offsetWidth > width;
        const flipY = p.y + 16 + tip.offsetHeight > height;
        const x = flipX ? Math.max(0, p.x - 12 - tip.offsetWidth) : p.x + 16;
        const y = flipY ? Math.max(0, p.y - 12 - tip.offsetHeight) : p.y + 16;
        tip.style.transform = `translate(${x}px, ${y}px)`;
      }
    });
  };

  const onMouseLeave = () => {
    pointer.current = null;
    setHovered(null);
  };

  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const hit = hitTest(blocks, e.clientX - rect.left, e.clientY - rect.top);
    if (hit !== null) onActivate(hit.data, topBlock(hit).data);
  };

  const onRightClick = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const hit = hitTest(blocks, e.clientX - rect.left, e.clientY - rect.top);
    if (hit !== null && hit.data.id !== null) onContextMenu(hit.data, e);
    else e.preventDefault();
  };

  return (
    <div
      ref={containerRef}
      onMouseMove={onMouseMove}
      onMouseLeave={onMouseLeave}
      onClick={onClick}
      onContextMenu={onRightClick}
      className="relative h-full min-h-0 w-full overflow-hidden rounded-xl"
    >
      <canvas ref={baseRef} className="absolute inset-0 h-full w-full" />
      <canvas ref={overlayRef} className="pointer-events-none absolute inset-0 h-full w-full" />
      {blocks.length === 0 && width > 0 && (
        <p className="absolute inset-0 grid place-items-center text-sm text-argila-suave">
          Nada a mostrar: esta pasta não ocupa espaço.
        </p>
      )}
      <div
        ref={tooltipRef}
        className={`pointer-events-none absolute left-0 top-0 z-10 flex max-w-xs flex-col gap-1 rounded-xl bg-dica-fundo px-3.5 py-3 text-sm text-creme-logo shadow-flutuante ${
          hovered === null ? "invisible" : ""
        }`}
      >
        {hovered !== null && <TooltipBody block={hovered} basePath={basePath} />}
      </div>
    </div>
  );
}

/** Name of a folder for "26% de Mateus" (the scanned root keeps its path, e.g. "C:"). */
function folderName(name: string): string {
  return name.replace(/[\\/]+$/, "") || name;
}

function TooltipBody({ block, basePath }: { block: Block; basePath: string }) {
  const node = block.data;
  const parent = block.parent?.data ?? node;
  const path = blockPath(block, basePath);
  const isDir = node.kind === "dir";
  const top = topBlock(block).data;
  const files = isDir || node.id === null ? ` · ${formatCount(node.fileCount)} arquivos` : "";
  return (
    <>
      <span className="font-semibold">{blockLabel(node)}</span>
      {node.known !== null && <span className="text-xs text-creme-logo/75">{badgeHint(node.known)}</span>}
      {path !== null && <span className="break-all font-mono text-xs text-creme-logo/75">{path}</span>}
      <span className="font-mono text-xs">
        {formatBytes(node.size)} · {formatPercent(node.size, parent.size)} de {folderName(parent.name)}
        {files}
      </span>
      {node.id !== null && node.kind !== "skipped" && (
        <span className="text-xs text-creme-logo/75">
          {isDir ? "Tipo que mais ocupa: " : "Tipo: "}
          {CATEGORY_LABEL[node.category]}
        </span>
      )}
      {node.kind === "skipped" && <span className="text-xs text-botao-claro">Não foi lido no escaneamento</span>}
      <span className="mt-0.5 text-xs text-creme-logo/60">
        {top.id === null
          ? "Clique para ver mais itens na lista"
          : canEnter(top)
            ? `Clique para abrir ${top.name}`
            : "Clique para selecionar"}
      </span>
    </>
  );
}
