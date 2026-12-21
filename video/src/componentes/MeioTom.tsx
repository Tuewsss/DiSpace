import { useLayoutEffect, useRef } from "react";

interface Props {
  largura: number;
  altura: number;
  /** Distância entre os centros dos pontos, em px. */
  passo: number;
  cor: string;
  /** Tamanho de 0 a 1 do ponto em (x, y). Calculado a partir do frame por quem chama. */
  tamanho: (x: number, y: number) => number;
  /** Muda a cada frame, para o canvas ser redesenhado. */
  frame: number;
}

/** Textura de meio-tom: uma grade de círculos cujo raio varia. Desenhada em canvas. */
export function MeioTom({ largura, altura, passo, cor, tamanho, frame }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, largura, altura);
    ctx.fillStyle = cor;
    const raioMax = passo * 0.5;
    for (let y = passo / 2; y < altura + passo; y += passo) {
      for (let x = passo / 2; x < largura + passo; x += passo) {
        const r = raioMax * Math.min(1, Math.max(0, tamanho(x, y)));
        if (r < 0.6) continue;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, [largura, altura, passo, cor, tamanho, frame]);

  return <canvas ref={ref} width={largura} height={altura} style={{ position: "absolute", inset: 0 }} />;
}
