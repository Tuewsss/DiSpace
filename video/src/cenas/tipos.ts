import { useCurrentFrame, useVideoConfig } from "remotion";
import { escala, type Paleta } from "../tema";

export interface PropsCena {
  paleta: Paleta;
  /** Frame do vídeo em que o corte começa. */
  inicio: number;
  /** Duração do corte, em frames. */
  duracao: number;
  /** Posição do corte na lista: muda a semente e detalhes quando a cena se repete. */
  variante: number;
}

/**
 * Medidas comuns das cenas. `t` é o frame do vídeo inteiro (não o do corte), para o movimento
 * continuar de onde estaria e cada repetição da cena ficar diferente.
 */
export function useCena(inicio: number) {
  const local = useCurrentFrame();
  const { width, height } = useVideoConfig();
  return { local, t: local + inicio, largura: width, altura: height, s: escala(width, height) };
}
