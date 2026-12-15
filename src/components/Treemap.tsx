import { useEffect, useMemo, useRef, useState, type MouseEvent, type RefObject } from "react";
import {
  hierarchy,
  treemap,
  treemapSquarify,
  type HierarchyRectangularNode,
} from "d3-hierarchy";
import type { NodeId, TreemapNode } from "../lib/api";
import { CATEGORY_COLOR, CATEGORY_LABEL, MERGED_COLOR, resolveColor } from "../lib/colors";
import { formatBytes, formatCount, formatPercent, joinPath } from "../lib/format";
import { canEnter } from "../store/scanStore";

type Block = HierarchyRectangularNode<TreemapNode>;

// Canvas colors come from the design tokens (resolved once, the canvas ignores CSS variables).
const SURFACE = "--papel-claro";
const INK = "--argila";
const SELECTED = "--destaque";
const HOVER = "--selo-texto";
const FONT = '500 12px "Instrument Sans", system-ui, sans-serif';
/** Height of the label strip on top of a folder that shows its children. */
const HEADER = 18;
const LINE = 14;

/** "outros (N itens)" for a merged block, the name otherwise. */
export function blockLabel(node: TreemapNode): string {
  if (node.id !== null) return node.name;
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
  return isFrame(b) && b.x1 - b.x0 > 48 && b.y1 - b.y0 > HEADER + 16;
}

/** Squarified layout; returns every block but the root, parents before children. */
function computeLayout(data: TreemapNode, width: number, height: number): Block[] {
  if (data.size <= 0 || width < 1 || height < 1) return [];
  const root = hierarchy(data, (d) => (d.children.length > 0 ? d.children : null))
    .sum((d) => (d.children.length > 0 ? 0 : d.size))
    .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
  const frame = (b: Block) => (isFrame(b) ? 2 : 0);
  return treemap<TreemapNode>()
    .tile(treemapSquarify)
    .size([width, height])
    .round(true)
    // 2px surface gap between first-level blocks, 1px (thinner) between grandchildren.
    .paddingInner((b) => (b.depth === 0 ? 2 : 1))
    .paddingTop((b) => (hasHeader(b) ? HEADER : frame(b)))
    .paddingRight(frame)
    .paddingBottom(frame)
    .paddingLeft(frame)(root)
    .descendants()
    .slice(1);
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

function drawText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number) {
  const shown = fit(ctx, text, maxWidth);
  if (shown !== null) ctx.fillText(shown, x, y);
}

function drawBase(ctx: CanvasRenderingContext2D, blocks: Block[], width: number, height: number) {
  const ink = resolveColor(INK);
  ctx.fillStyle = resolveColor(SURFACE);
  ctx.fillRect(0, 0, width, height);
  ctx.font = FONT;
  ctx.textBaseline = "top";
  for (const b of blocks) {
    const w = b.x1 - b.x0;
    const h = b.y1 - b.y0;
    if (w < 1 || h < 1) continue;
    const color = resolveColor(blockColor(b.data));
    if (isFrame(b)) {
      ctx.fillStyle = color;
      ctx.fillRect(b.x0, b.y0, w, h);
      if (hasHeader(b)) {
        ctx.fillStyle = ink;
        drawText(ctx, `${blockLabel(b.data)} · ${formatBytes(b.data.size)}`, b.x0 + 4, b.y0 + 3, w - 8);
      }
      continue;
    }
    // Grandchildren are drawn a step lighter than the frame that holds them.
    ctx.fillStyle = color;
    ctx.fillRect(b.x0, b.y0, w, h);
    if (b.depth > 1) {
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = resolveColor(SURFACE);
      ctx.fillRect(b.x0, b.y0, w, h);
      ctx.globalAlpha = 1;
    }
    if (w > 40 && h > LINE + 4) {
      ctx.fillStyle = ink;
      drawText(ctx, blockLabel(b.data), b.x0 + 4, b.y0 + 3, w - 8);
      if (h > 2 * LINE + 6) drawText(ctx, formatBytes(b.data.size), b.x0 + 4, b.y0 + 3 + LINE, w - 8);
    }
  }
}

function strokeBlock(ctx: CanvasRenderingContext2D, b: Block, color: string, width: number) {
  const w = b.x1 - b.x0;
  const h = b.y1 - b.y0;
  if (w < width * 2 || h < width * 2) {
    ctx.fillStyle = color;
    ctx.fillRect(b.x0, b.y0, Math.max(w, 1), Math.max(h, 1));
    return;
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.strokeRect(b.x0 + width / 2, b.y0 + width / 2, w - width, h - width);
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
}

/** Canvas treemap: first-level children as blocks, grandchildren inside them. */
export function Treemap({ data, basePath, selectedId, onActivate, onContextMenu }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const baseRef = useRef<HTMLCanvasElement | null>(null);
  const overlayRef = useRef<HTMLCanvasElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const { width, height } = useSize(containerRef);
  const [hovered, setHovered] = useState<Block | null>(null);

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

  // The canvas does not redraw by itself when the bundled font finishes loading.
  const [fontsReady, setFontsReady] = useState(document.fonts.status === "loaded");
  useEffect(() => {
    if (fontsReady) return;
    let alive = true;
    void document.fonts.load(FONT).then(() => {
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
  }, [blocks, width, height, fontsReady]);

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
  }, [blocks, hovered, selectedId, width, height]);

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
      className="relative h-full min-h-0 w-full overflow-hidden rounded-lg"
    >
      <canvas ref={baseRef} className="absolute inset-0 h-full w-full" />
      <canvas ref={overlayRef} className="pointer-events-none absolute inset-0 h-full w-full" />
      {blocks.length === 0 && width > 0 && (
        <p className="absolute inset-0 grid place-items-center text-sm text-slate-500">
          Nada a mostrar: esta pasta não ocupa espaço.
        </p>
      )}
      <div
        ref={tooltipRef}
        className={`pointer-events-none absolute left-0 top-0 z-10 max-w-sm rounded-md border border-slate-700 bg-slate-900/95 px-3 py-2 text-xs shadow-lg ${
          hovered === null ? "invisible" : ""
        }`}
      >
        {hovered !== null && <TooltipBody block={hovered} basePath={basePath} />}
      </div>
    </div>
  );
}

function TooltipBody({ block, basePath }: { block: Block; basePath: string }) {
  const node = block.data;
  const parentSize = block.parent?.data.size ?? node.size;
  const path = blockPath(block, basePath);
  const isDir = node.kind === "dir";
  const top = topBlock(block).data;
  return (
    <>
      <div className="flex items-center gap-2 font-medium text-slate-100">
        <span
          className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm"
          style={{ background: blockColor(node) }}
        />
        <span className="truncate">{blockLabel(node)}</span>
      </div>
      {path !== null && <div className="mt-1 break-all text-slate-400">{path}</div>}
      <div className="mt-1 tabular-nums text-slate-200">
        {formatBytes(node.size)} · {formatPercent(node.size, parentSize)} da pasta
      </div>
      {(isDir || node.id === null) && (
        <div className="tabular-nums text-slate-400">{formatCount(node.fileCount)} arquivos</div>
      )}
      {node.id !== null && node.kind !== "skipped" && (
        <div className="text-slate-400">
          {isDir ? "Tipo predominante: " : "Tipo: "}
          {CATEGORY_LABEL[node.category]}
        </div>
      )}
      {node.kind === "skipped" && <div className="text-amber-400">Ignorado na varredura</div>}
      <div className="mt-1 text-slate-500">
        {top.id === null
          ? "Clique para ver mais itens na lista"
          : canEnter(top)
            ? `Clique para abrir ${top.name}`
            : "Clique para selecionar"}
      </div>
    </>
  );
}
