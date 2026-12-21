import { useCallback } from "react";
import { AbsoluteFill } from "remotion";
import { Pontilhado } from "../componentes/Pontilhado";
import { useCena, type PropsCena } from "./tipos";

/** Cena 6: pontilhado Bayer girando em espiral em volta do gato. */
export function PontilhadoVortice({ paleta, inicio, variante }: PropsCena) {
  const { t, largura, altura, s } = useCena(inicio);
  const cx = largura / 2;
  const cy = altura / 2;

  const intensidade = useCallback(
    (x: number, y: number) => {
      const dx = x - cx;
      const dy = y - cy;
      const r = Math.hypot(dx, dy) / s;
      const angulo = Math.atan2(dy, dx);
      // Braços da espiral: o ângulo avança com a distância e gira com o tempo.
      const onda = Math.sin(angulo * 4 + r * 0.018 - t * 0.32);
      const queda = Math.min(1, r / 260);
      return (0.5 + 0.5 * onda) * queda;
    },
    [cx, cy, s, t],
  );

  return (
    <AbsoluteFill style={{ backgroundColor: paleta.base }}>
      <Pontilhado
        largura={largura}
        altura={altura}
        ponto={Math.round(9 * s)}
        cor={variante % 2 === 0 ? paleta.destaque : paleta.apoio}
        intensidade={intensidade}
        frame={t}
      />
    </AbsoluteFill>
  );
}
