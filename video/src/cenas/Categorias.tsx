import { AbsoluteFill } from "remotion";
import { CATEGORIAS, FONTE, NOME_CATEGORIA } from "../tema";
import { useCena, type PropsCena } from "./tipos";

/** Cena 4: anel girando com os nomes das categorias, cada um no tom da sua categoria. */
export function Categorias({ paleta, inicio, variante }: PropsCena) {
  const { t, largura, altura, s } = useCena(inicio);
  const cx = largura / 2;
  const cy = altura / 2;
  const aneis = [
    { raio: 300 * s, sentido: 1, corpo: 30 * s },
    { raio: 470 * s, sentido: -1, corpo: 38 * s },
  ];

  return (
    <AbsoluteFill style={{ backgroundColor: paleta.base, overflow: "hidden" }}>
      {aneis.map((anel, a) =>
        CATEGORIAS.map((cat, i) => {
          const angulo = (i / CATEGORIAS.length) * Math.PI * 2 + anel.sentido * t * 0.035 + a * 0.45 + variante;
          // Elipse no 16:9, círculo no quadrado.
          const rx = anel.raio * (largura > altura ? 1.45 : 1);
          const x = cx + Math.cos(angulo) * rx;
          const y = cy + Math.sin(angulo) * anel.raio * 0.82;
          return (
            <div
              key={`${a}-${cat}`}
              style={{
                position: "absolute",
                left: x,
                top: y,
                transform: "translate(-50%, -50%)",
                padding: `${12 * s}px ${24 * s}px`,
                borderRadius: 999,
                backgroundColor: paleta.categoria[cat],
                color: paleta.tintaBloco,
                fontFamily: FONTE.rotulo,
                fontWeight: 600,
                fontSize: anel.corpo,
                whiteSpace: "nowrap",
              }}
            >
              {NOME_CATEGORIA[cat]}
            </div>
          );
        }),
      )}
    </AbsoluteFill>
  );
}
