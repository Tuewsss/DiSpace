import { AbsoluteFill } from "remotion";
import { CATEGORIAS, FONTE } from "../tema";
import { useCena, type PropsCena } from "./tipos";

const PALAVRA = "DISPACE";

/** Cena 8: tiles com as letras D-I-S-P-A-C-E deslizando em linhas alternadas. */
export function Letras({ paleta, inicio, variante }: PropsCena) {
  const { t, largura, altura, s } = useCena(inicio);
  const lado = 150 * s;
  const passo = lado + 12 * s;
  const linhas = Math.ceil(altura / passo) + 1;
  const colunas = Math.ceil(largura / passo) + 3;

  return (
    <AbsoluteFill style={{ backgroundColor: paleta.base, overflow: "hidden" }}>
      {Array.from({ length: linhas }, (_, l) => {
        const direcao = l % 2 === 0 ? 1 : -1;
        const andado = (t * 9 * s * direcao) % passo;
        const deslocamento = andado - passo; // começa uma casa para fora, para não abrir buraco
        const casasAndadas = Math.floor((t * 9 * s) / passo) * direcao;
        return Array.from({ length: colunas }, (_, c) => {
          const indice = c - casasAndadas + l * 2 + variante;
          const letra = PALAVRA[((indice % PALAVRA.length) + PALAVRA.length) % PALAVRA.length];
          const cat = CATEGORIAS[(((indice + l) % CATEGORIAS.length) + CATEGORIAS.length) % CATEGORIAS.length];
          return (
            <div
              key={`${l}-${c}`}
              style={{
                position: "absolute",
                left: c * passo + deslocamento,
                top: l * passo - lado * 0.3,
                width: lado,
                height: lado,
                borderRadius: 26 * s,
                backgroundColor: paleta.categoria[cat],
                color: paleta.tintaBloco,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: FONTE.titulo,
                fontWeight: 800,
                fontSize: lado * 0.62,
                lineHeight: 1,
              }}
            >
              {letra}
            </div>
          );
        });
      })}
    </AbsoluteFill>
  );
}
