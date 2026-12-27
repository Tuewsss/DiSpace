import { useEffect, useRef } from "react";
import { isSnowSeason, startSnow } from "../../lib/snow";

/** Christmas snow behind the content of the parent, which must be `relative isolate`. */
export function Snow() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;
    return startSnow(canvas, host);
  }, []);

  if (!isSnowSeason()) return null;
  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 -z-10 h-full w-full" />;
}
