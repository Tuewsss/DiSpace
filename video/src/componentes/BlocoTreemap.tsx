import { BLOCO, FONTE } from "../tema";

interface Props {
  x: number;
  y: number;
  w: number;
  h: number;
  cor: string;
  tinta: string;
  /** Escala da tela (1 em 1080p). */
  s: number;
  /** Bloco de dentro de outro: cantos de 9 px em vez de 12 px, como no app. */
  interno?: boolean;
  nome?: string;
  tamanho?: string;
  /** Rotação em graus (a Lixeira derruba os blocos). */
  giro?: number;
}

/**
 * Um bloco no estilo do treemap do app: cantos arredondados, nome em Instrument Sans 600 e
 * tamanho em JetBrains Mono 500, no canto de cima. O texto só aparece se couber.
 */
export function BlocoTreemap({ x, y, w, h, cor, tinta, s, interno = false, nome, tamanho, giro = 0 }: Props) {
  if (w <= 0 || h <= 0) return null;
  const raio = Math.min((interno ? BLOCO.raioInterno : BLOCO.raio) * s * 1.4, w / 2, h / 2);
  const corpo = (interno ? 18 : 22) * s;
  const cabe = w > 110 * s && h > 44 * s;
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: w,
        height: h,
        borderRadius: raio,
        backgroundColor: cor,
        color: tinta,
        overflow: "hidden",
        padding: `${10 * s}px ${12 * s}px`,
        boxSizing: "border-box",
        transform: giro ? `rotate(${giro}deg)` : undefined,
      }}
    >
      {cabe && nome && (
        <div style={{ display: "flex", gap: 8 * s, alignItems: "baseline", whiteSpace: "nowrap" }}>
          <span
            style={{
              fontFamily: FONTE.rotulo,
              fontWeight: 600,
              fontSize: corpo,
              overflow: "hidden",
              textOverflow: "ellipsis",
              minWidth: 0,
            }}
          >
            {nome}
          </span>
          {tamanho && w > 200 * s && (
            <span style={{ fontFamily: FONTE.mono, fontWeight: 500, fontSize: corpo * 0.88, flexShrink: 0 }}>
              {tamanho}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
