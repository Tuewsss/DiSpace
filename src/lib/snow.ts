/**
 * Christmas snow: a canvas behind the content, with flakes that fall and pile up on top of the
 * elements marked `data-neve`. No dependencies, so the app and the site share this file.
 */

/** The snow stops by itself after January 6 (local time of whoever is looking). */
const SNOW_ENDS = new Date(2027, 0, 7).getTime();

export function isSnowSeason(now: number = Date.now()): boolean {
  return now < SNOW_ENDS;
}

interface Flake {
  x: number;
  y: number;
  /** Radius in px. */
  r: number;
  /** Fall speed in px per second. */
  speed: number;
  sway: number;
  phase: number;
  alpha: number;
}

/** Snow on top of one element: a height for every COLUMN px of its width. */
interface Pile {
  element: Element;
  /** Live styles of the element and its parents up to the host: the snow fades in along with them. */
  styles: CSSStyleDeclaration[];
  /** Makes each pile uneven in its own way; fixed, so the shape stays when the element moves. */
  seed: number;
  left: number;
  top: number;
  width: number;
  radius: number;
  heights: Float32Array;
}

const FRAME_MS = 1000 / 30;
const AREA_PER_FLAKE = 11000;
const MAX_FLAKES = 130;
const COLUMN = 4;
const MAX_HEIGHT = 7;
/** Seconds for the piles to fill up, besides what the flakes add where they land. */
const FILL_SECONDS = 50;
const MEASURE_MS = 500;

const random = (min: number, max: number) => min + Math.random() * (max - min);

/**
 * Starts the snow inside `host` (which must be positioned) and returns the function that stops it.
 * With `falling` off there are no flakes: the snow only piles up.
 */
export function startSnow(canvas: HTMLCanvasElement, host: HTMLElement, falling = true): () => void {
  const context = canvas.getContext("2d");
  if (context === null) return () => undefined;
  const ctx = context;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

  let width = 0;
  let height = 0;
  let color = "";
  /** Thin line that keeps the snow visible on the light theme; transparent on the dark one. */
  let outline = "";
  let flakes: Flake[] = [];
  let piles: Pile[] = [];
  let frame = 0;
  let last = 0;
  let measuredAt = -Infinity;
  let onScreen = false;

  const newFlake = (y: number): Flake => {
    const near = Math.random();
    return {
      x: random(0, width),
      y,
      r: 0.7 + near * 1.3,
      speed: 16 + near * 26,
      sway: random(3, 10),
      phase: random(0, Math.PI * 2),
      alpha: 0.45 + near * 0.5,
    };
  };

  /** Follows the size of the host, the theme color and the position of the marked elements. */
  function measure() {
    const box = host.getBoundingClientRect();
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    if (box.width !== width || box.height !== height || canvas.width !== Math.round(box.width * scale)) {
      width = box.width;
      height = box.height;
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      const count = falling ? Math.min(MAX_FLAKES, Math.round((width * height) / AREA_PER_FLAKE)) : 0;
      flakes = Array.from({ length: count }, () => newFlake(random(0, height)));
    }
    const style = getComputedStyle(host);
    color = style.getPropertyValue("--neve").trim();
    outline = style.getPropertyValue("--neve-contorno").trim();
    piles = Array.from(host.querySelectorAll("[data-neve]")).flatMap((element) => {
      const rect = element.getBoundingClientRect();
      if (rect.width === 0) return []; // Not displayed at this screen size.
      const old = piles.find((p) => p.element === element);
      const columns = Math.max(2, Math.ceil(rect.width / COLUMN) + 1);
      const styles: CSSStyleDeclaration[] = [];
      for (let e: Element | null = element; e !== null && e !== host; e = e.parentElement) {
        styles.push(getComputedStyle(e));
      }
      return {
        element,
        styles,
        seed: old?.seed ?? rect.left - box.left,
        left: rect.left - box.left,
        top: rect.top - box.top,
        width: rect.width,
        radius: parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0,
        heights: old !== undefined && old.heights.length === columns ? old.heights : new Float32Array(columns),
      };
    });
  }

  /** Between measures, keeps the snow on elements that move (hover, entrance, sideways scroll). */
  function follow() {
    const box = host.getBoundingClientRect();
    for (const pile of piles) {
      const rect = pile.element.getBoundingClientRect();
      pile.left = rect.left - box.left;
      pile.top = rect.top - box.top;
    }
  }

  /** Highest the snow gets at a column: uneven, and thin near the rounded corners. */
  function limit(pile: Pile, i: number): number {
    const x = Math.min(i * COLUMN, pile.width);
    const edge = Math.min(1, Math.min(x, pile.width - x) / Math.max(pile.radius, 12));
    const uneven = 0.72 + 0.16 * Math.sin(x / 47 + pile.seed) + 0.12 * Math.sin(x / 19);
    return MAX_HEIGHT * uneven * Math.sqrt(edge);
  }

  function step(seconds: number, now: number) {
    for (const flake of flakes) {
      const before = flake.y;
      flake.y += flake.speed * seconds;
      const x = flake.x + Math.sin(now / 1400 + flake.phase) * flake.sway;
      const hit = piles.find(
        (p) => before <= p.top && flake.y > p.top && x > p.left && x < p.left + p.width,
      );
      if (hit !== undefined) {
        const column = Math.round((x - hit.left) / COLUMN);
        for (let i = column - 3; i <= column + 3; i++) {
          if (i < 0 || i >= hit.heights.length) continue;
          const grown = hit.heights[i] + flake.r * (0.5 - Math.abs(i - column) * 0.12);
          hit.heights[i] = Math.min(limit(hit, i), grown);
        }
      }
      if (hit !== undefined || flake.y > height + 4) Object.assign(flake, newFlake(-4));
    }
    for (const pile of piles) {
      for (let i = 0; i < pile.heights.length; i++) {
        const max = limit(pile, i);
        pile.heights[i] = Math.min(max, pile.heights[i] + (max * seconds) / FILL_SECONDS);
      }
    }
  }

  /** The element covers the lower part of the shape, so the snow follows its rounded corners. */
  function drawPile({ left, top, width: w, radius, heights }: Pile) {
    const corner = (x: number) => {
      const inside = Math.min(x, w - x);
      return inside >= radius ? 0 : radius - Math.sqrt(radius * radius - (radius - inside) ** 2);
    };
    ctx.beginPath();
    ctx.moveTo(left, top + radius);
    heights.forEach((h, i) => {
      const x = Math.min(i * COLUMN, w);
      ctx.lineTo(left + x, top + corner(x) - h);
    });
    ctx.lineTo(left + w, top + radius);
    ctx.stroke();
    ctx.closePath();
    ctx.fill();
  }

  function draw(now: number) {
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = color;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.5;
    if (!reduced.matches) {
      for (const flake of flakes) {
        ctx.globalAlpha = flake.alpha;
        ctx.beginPath();
        ctx.arc(flake.x + Math.sin(now / 1400 + flake.phase) * flake.sway, flake.y, flake.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fill();
      }
    }
    for (const pile of piles) {
      ctx.globalAlpha = pile.styles.reduce((alpha, style) => alpha * parseFloat(style.opacity), 1);
      drawPile(pile);
    }
  }

  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    if (now - last < FRAME_MS - 2) return;
    // A long pause (hidden window) must not become one big jump.
    const seconds = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (now - measuredAt > MEASURE_MS) {
      measuredAt = now;
      measure();
    } else {
      follow();
    }
    step(seconds, now);
    draw(now);
  }

  /** Reduced motion: nothing falls, only the snow already on the cards. */
  function still() {
    measure();
    for (const pile of piles) pile.heights.forEach((_, i) => (pile.heights[i] = limit(pile, i)));
    draw(0);
  }

  function update() {
    cancelAnimationFrame(frame);
    // Off screen, the canvas gives its memory back; the next measure restores its size.
    if (!onScreen) canvas.width = canvas.height = 0;
    if (document.hidden || !onScreen) return;
    measuredAt = -Infinity;
    if (reduced.matches) still();
    else frame = requestAnimationFrame(tick);
  }

  const visible = new IntersectionObserver((entries) => {
    onScreen = entries[entries.length - 1].isIntersecting;
    update();
  });
  // Without the animation loop, size, card and theme changes have to redraw it.
  const redraw = () => {
    if (reduced.matches && !document.hidden && onScreen) still();
  };
  const resized = new ResizeObserver(redraw);
  const changed = new MutationObserver(redraw);

  visible.observe(host);
  resized.observe(host);
  changed.observe(host, { childList: true, subtree: true });
  changed.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  document.addEventListener("visibilitychange", update);
  reduced.addEventListener("change", update);
  // Scroll events do not bubble; capture hears the ones of any list inside the host.
  host.addEventListener("scroll", redraw, { capture: true, passive: true });

  return () => {
    cancelAnimationFrame(frame);
    visible.disconnect();
    resized.disconnect();
    changed.disconnect();
    document.removeEventListener("visibilitychange", update);
    reduced.removeEventListener("change", update);
    host.removeEventListener("scroll", redraw, { capture: true });
  };
}
