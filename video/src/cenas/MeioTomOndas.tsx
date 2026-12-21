import { useCallback } from "react";
import { AbsoluteFill } from "remotion";
import { MeioTom } from "../componentes/MeioTom";
import { useCena, type PropsCena } from "./tipos";

/** Cena 7: campo de meio-tom pulsando em ondas diagonais. */
export function MeioTomOndas({ paleta, inicio }: PropsCena) {
  const { t, largura, altura, s } = useCena(inicio);

  const tamanho = useCallback(
    (x: number, y: number) => {
      const diagonal = (x + y) / s;
      return 0.5 + 0.5 * Math.sin(diagonal * 0.012 - t * 0.45);
    },
    [s, t],
  );

  return (
    <AbsoluteFill style={{ backgroundColor: paleta.base }}>
      <MeioTom largura={largura} altura={altura} passo={26 * s} cor={paleta.destaque} tamanho={tamanho} frame={t} />
    </AbsoluteFill>
  );
}
