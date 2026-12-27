import { AbsoluteFill } from "remotion";
import { FONTE, NOME_CATEGORIA, type Categoria } from "../tema";
import { useCena, type PropsCena } from "./tipos";

interface Anel {
  nomes: Categoria[];
  /** Ângulo do primeiro nome no meio do corte (o eixo y cresce para baixo). */
  angulo: number;
  sentido: 1 | -1;
  corpo: number;
  /** Raios horizontal e vertical em cada formato, em 1080p. */
  largo: [number, number];
  quadrado: [number, number];
}

/**
 * Cada categoria aparece uma vez só. Os raios e ângulos deixam os nomes afastados entre si, do gato
 * e das bordas durante o corte inteiro; o nome mais comprido (archive) fica no meio, embaixo.
 */
const ANEIS: Anel[] = [
  {
    nomes: ["other", "image"],
    angulo: -Math.PI / 2,
    sentido: 1,
    corpo: 34,
    largo: [450, 210],
    quadrado: [265, 205],
  },
  {
    nomes: ["archive", "system", "appData", "document", "video"],
    angulo: Math.PI / 2,
    sentido: -1,
    corpo: 38,
    largo: [715, 430],
    quadrado: [375, 435],
  },
];

/** Cena 4: dois anéis girando em sentidos opostos com os nomes das categorias, cada um no seu tom. */
export function Categorias({ paleta, inicio, duracao }: PropsCena) {
  const { local, largura, altura, s } = useCena(inicio);
  const cx = largura / 2;
  const cy = altura / 2;
  // Giro contado do meio do corte, para os nomes se afastarem pouco da posição de ANEIS.
  const giro = (local - (duracao - 1) / 2) * 0.035;

  return (
    <AbsoluteFill style={{ backgroundColor: paleta.base, overflow: "hidden" }}>
      {ANEIS.map((anel) =>
        anel.nomes.map((cat, i) => {
          const angulo = anel.angulo + (i / anel.nomes.length) * Math.PI * 2 + anel.sentido * giro;
          const [rx, ry] = largura > altura ? anel.largo : anel.quadrado;
          const x = cx + Math.cos(angulo) * rx * s;
          const y = cy + Math.sin(angulo) * ry * s;
          return (
            <div
              key={cat}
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
                fontSize: anel.corpo * s,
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
