import { useEffect, useRef } from "react";
// O mesmo código da neve do app. Só este arquivo é compartilhado: ele não importa nada.
import { isSnowSeason, startSnow } from "../../../src/lib/snow";

/**
 * Neve de Natal atrás do conteúdo do elemento pai, que precisa ser `relative isolate`. Ela se junta
 * em cima do que tiver `data-neve` e fundo opaco. Com `falling={false}`, só se junta: nada cai.
 */
export function Snow({ falling = true }: { falling?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;
    return startSnow(canvas, host, falling);
  }, [falling]);

  if (!isSnowSeason()) return null;
  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 h-full w-full" />;
}
