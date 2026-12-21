import { useLayoutEffect, useRef } from "react";

/** Matriz de Bayer 4x4 (ordered dithering): o limiar de cada ponto na sua célula. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

interface Props {
  largura: number;
  altura: number;
  /** Lado de cada ponto quadrado, em px (6 a 10 px em 1080p). */
  ponto: number;
  cor: string;
  /** Intensidade de 0 a 1 no ponto (x, y) da tela. Calculada a partir do frame por quem chama. */
  intensidade: (x: number, y: number) => number;
  /** Muda a cada frame, para o canvas ser redesenhado. */
  frame: number;
}

/** Textura de pontilhado Bayer 4x4 desenhada em canvas. */
export function Pontilhado({ largura, altura, ponto, cor, intensidade, frame }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, largura, altura);
    ctx.fillStyle = cor;
    const colunas = Math.ceil(largura / ponto);
    const linhas = Math.ceil(altura / ponto);
    const lado = Math.max(1, ponto - Math.max(1, ponto * 0.18));
    for (let gy = 0; gy < linhas; gy++) {
      for (let gx = 0; gx < colunas; gx++) {
        const limiar = (BAYER[(gy % 4) * 4 + (gx % 4)] + 0.5) / 16;
        if (intensidade(gx * ponto + ponto / 2, gy * ponto + ponto / 2) > limiar) {
          ctx.fillRect(gx * ponto, gy * ponto, lado, lado);
        }
      }
    }
  }, [largura, altura, ponto, cor, intensidade, frame]);

  return <canvas ref={ref} width={largura} height={altura} style={{ position: "absolute", inset: 0 }} />;
}
