import { AbsoluteFill } from "remotion";
import { MOCK_ROOT, type MockNode } from "../../../site/src/lib/mockDisk";
import { FONTE } from "../tema";
import { useCena, type PropsCena } from "./tipos";

/** Nomes de pastas do disco de exemplo (AppData, Vídeos, Games, Temp, OneDrive...). */
function nomesDePastas(): string[] {
  const nomes = new Set<string>();
  const visitar = (no: MockNode) => {
    for (const filho of no.children ?? []) {
      if (filho.kind === "folder" && !filho.name.includes("\\")) nomes.add(filho.name);
      visitar(filho);
    }
  };
  visitar(MOCK_ROOT);
  return [...nomes];
}

const NOMES = nomesDePastas();

/** Cena 2: faixas de nomes de pastas rolando em direções alternadas. */
export function Pastas({ paleta, inicio, variante }: PropsCena) {
  const { t, altura, s } = useCena(inicio);
  const corpo = 128 * s;
  const linha = corpo * 1.08;
  const linhas = Math.ceil(altura / linha) + 1;

  return (
    <AbsoluteFill style={{ backgroundColor: paleta.base, overflow: "hidden" }}>
      {Array.from({ length: linhas }, (_, i) => {
        const direcao = i % 2 === 0 ? 1 : -1;
        // Cada faixa começa num nome diferente e anda numa velocidade um pouco diferente.
        const inicioNomes = (i * 3 + variante) % NOMES.length;
        const texto = [...NOMES.slice(inicioNomes), ...NOMES.slice(0, inicioNomes)].join("  ·  ");
        const velocidade = (26 + (i % 3) * 7) * s;
        const deslocamento = direcao > 0 ? -9000 * s + t * velocidade : -(i * 400 * s) - t * velocidade;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              top: i * linha - linha * 0.35,
              left: 0,
              whiteSpace: "nowrap",
              fontFamily: FONTE.titulo,
              fontWeight: 800,
              fontSize: corpo,
              letterSpacing: "-0.03em",
              lineHeight: 1,
              color: i % 2 === 0 ? paleta.tinta : paleta.destaque,
              transform: `translateX(${deslocamento}px)`,
            }}
          >
            {`${texto}  ·  ${texto}  ·  ${texto}`}
          </div>
        );
      })}
    </AbsoluteFill>
  );
}
