import { AbsoluteFill } from "remotion";
import { BLOCO } from "../tema";
import { useCena, type PropsCena } from "./tipos";

const QUANTOS = 14;

/** Cena 11: retângulos arredondados se expandindo do centro para fora. */
export function Tunel({ paleta, inicio }: PropsCena) {
  const { t, largura, altura, s } = useCena(inicio);
  const proporcao = largura / altura;

  return (
    <AbsoluteFill style={{ backgroundColor: paleta.base, overflow: "hidden" }}>
      {Array.from({ length: QUANTOS }, (_, i) => {
        // Cada anel avança de 0 a 1 e recomeça no centro; o crescimento acelera para fora.
        const fase = ((t * 0.035 + i / QUANTOS) % 1 + 1) % 1;
        const alcance = Math.pow(fase, 2.2) * 1.25;
        const h = altura * alcance;
        const w = h * proporcao;
        // Anéis menores que a placa do gato apareceriam cortados por ela.
        if (h < 230 * s) return null;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: largura / 2 - w / 2,
              top: altura / 2 - h / 2,
              width: w,
              height: h,
              boxSizing: "border-box",
              borderRadius: BLOCO.raio * s * (1 + alcance * 4),
              border: `${(3 + fase * 9) * s}px solid ${i % 2 === 0 ? paleta.apoio : paleta.destaque}`,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
}
