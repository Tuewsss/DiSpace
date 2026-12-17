export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Worst aspect ratio of a row of areas laid along a side of length `side`. */
function worst(row: number[], side: number): number {
  const sum = row.reduce((a, b) => a + b, 0);
  const max = Math.max(...row);
  const min = Math.min(...row);
  const s2 = side * side;
  const sum2 = sum * sum;
  return Math.max((s2 * max) / sum2, sum2 / (s2 * min));
}

/**
 * Squarified treemap (Bruls, Huizing, van Wijk): splits `rect` into one rectangle per value,
 * area proportional to the value, as close to squares as it can. Values must be positive and
 * sorted from largest to smallest; the result keeps their order.
 */
export function squarify(values: number[], rect: Rect): Rect[] {
  const total = values.reduce((a, b) => a + b, 0);
  if (total <= 0 || rect.w <= 0 || rect.h <= 0) return values.map(() => ({ x: rect.x, y: rect.y, w: 0, h: 0 }));

  const scale = (rect.w * rect.h) / total;
  const areas = values.map((v) => v * scale);
  const out: Rect[] = [];
  let { x, y, w, h } = rect;
  let i = 0;

  while (i < areas.length) {
    const side = Math.min(w, h);
    let row = [areas[i]];
    let j = i + 1;
    while (j < areas.length) {
      const next = [...row, areas[j]];
      if (worst(next, side) > worst(row, side)) break;
      row = next;
      j++;
    }

    const rowSum = row.reduce((a, b) => a + b, 0);
    if (w >= h) {
      // A column on the left side.
      const colW = rowSum / h;
      let cy = y;
      for (const area of row) {
        const cellH = area / colW;
        out.push({ x, y: cy, w: colW, h: cellH });
        cy += cellH;
      }
      x += colW;
      w -= colW;
    } else {
      // A row along the top.
      const rowH = rowSum / w;
      let cx = x;
      for (const area of row) {
        const cellW = area / rowH;
        out.push({ x: cx, y, w: cellW, h: rowH });
        cx += cellW;
      }
      y += rowH;
      h -= rowH;
    }
    i = j;
  }
  return out;
}
