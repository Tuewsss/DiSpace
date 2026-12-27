import { AbsoluteFill, interpolate, spring, useVideoConfig } from "remotion";
import { tr } from "../../../site/src/lib/i18n";
import { FONTE, type Paleta } from "../tema";
import { useCena, type PropsCena } from "./tipos";

interface PropsBarra {
  paleta: Paleta;
  s: number;
  x: number;
  y: number;
  largura: number;
  titulo: string;
  porcentagem: number;
  corBarra: string;
  corNumero: string;
  tremor: number;
}

/** Um cartão no estilo do ScanProgress do app: título, % em mono e barra arredondada. */
function CartaoBarra({ paleta, s, x, y, largura, titulo, porcentagem, corBarra, corNumero, tremor }: PropsBarra) {
  return (
    <div
      style={{
        position: "absolute",
        left: x + tremor,
        top: y,
        width: largura,
        boxSizing: "border-box",
        padding: `${30 * s}px ${40 * s}px`,
        borderRadius: 24 * s,
        backgroundColor: paleta.cartao,
        display: "flex",
        flexDirection: "column",
        gap: 20 * s,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <span
          style={{
            fontFamily: FONTE.titulo,
            fontWeight: 800,
            fontSize: 46 * s,
            letterSpacing: "-0.03em",
            color: paleta.tinta,
          }}
        >
          {titulo}
        </span>
        <span style={{ fontFamily: FONTE.mono, fontWeight: 500, fontSize: 44 * s, color: corNumero }}>
          {Math.floor(porcentagem)}%
        </span>
      </div>
      <div style={{ height: 18 * s, borderRadius: 999, backgroundColor: paleta.base, overflow: "hidden" }}>
        <div style={{ width: `${porcentagem}%`, height: "100%", borderRadius: 999, backgroundColor: corBarra }} />
      </div>
    </div>
  );
}

/** Frame do corte em que a barra do DiSpace chega a 100% (o "plim" toca aqui). */
export function frameDos100(duracao: number): number {
  return Math.round(duracao * 0.7);
}

/**
 * Cena 12 (o corte mais longo): em cima, outro analisador travado em 99% e tremendo; embaixo,
 * o DiSpace indo até 100% na cor de destaque.
 */
export function SemTravar({ paleta, inicio, duracao }: PropsCena) {
  const { local, largura, altura, s } = useCena(inicio);
  const { fps } = useVideoConfig();
  const larguraCartao = Math.min(960 * s, largura - 80 * s);
  const x = largura / 2 - larguraCartao / 2;

  const tremor = Math.sin(local * 2.7) * 5 * s;
  const avanco = spring({ frame: local, fps, durationInFrames: frameDos100(duracao), config: { damping: 200 } });
  const dispace = interpolate(avanco, [0, 1], [72, 100]);

  return (
    <AbsoluteFill style={{ backgroundColor: paleta.base }}>
      <CartaoBarra
        paleta={paleta}
        s={s}
        x={x}
        y={altura / 2 - 130 * s - 170 * s}
        largura={larguraCartao}
        titulo={tr("outro analisador", "another analyzer")}
        porcentagem={99}
        corBarra={paleta.tintaSuave}
        corNumero={paleta.tintaSuave}
        tremor={tremor}
      />
      <CartaoBarra
        paleta={paleta}
        s={s}
        x={x}
        y={altura / 2 + 130 * s}
        largura={larguraCartao}
        titulo="DiSpace"
        porcentagem={dispace}
        corBarra={paleta.destaque}
        corNumero={paleta.destaque}
        tremor={0}
      />
    </AbsoluteFill>
  );
}
