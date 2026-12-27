import { useCallback } from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { tr } from "../../../site/src/lib/i18n";
import { Gato } from "../componentes/Gato";
import { Pontilhado } from "../componentes/Pontilhado";
import { escala, FONTE, PALETAS } from "../tema";

export const NOME = "DiSpace";
const FRASE = tr(
  "Saiba o que pesa no seu SSD e o que dá pra apagar.",
  "See what's filling your SSD and what you can delete.",
);
const RODAPE = tr("dispace.pages.dev · grátis e de código aberto", "dispace.pages.dev · free and open source");

/** Frames do roteiro, contados do começo do encerramento (os sons em sons.ts seguem estes). */
export const DESLIZA = 2; // o gato começa a ir para a esquerda
export const DIGITA = 12; // primeira letra
export const POR_LETRA = 3;
const FRASE_EM = DIGITA + NOME.length * POR_LETRA + 3;
const RODAPE_EM = FRASE_EM + 9;
const ENTRADA = 6; // frames para a frase e o rodapé subirem até o lugar

interface Props {
  duracao: number;
}

/**
 * Encerramento: fundo argila com pontilhado sutil, o gato desliza para a esquerda, "DiSpace" é
 * digitado ao lado, depois a frase do site e o endereço. Os últimos 20 frames ficam parados.
 */
export function Encerramento({ duracao }: Props) {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const s = escala(width, height);
  const paleta = PALETAS.argila;
  const parado = Math.max(RODAPE_EM + ENTRADA, duracao - 20);
  const f = Math.min(frame, parado); // daqui em diante nada se mexe

  const ida = spring({ frame: f - DESLIZA, fps, durationInFrames: 10, config: { damping: 200 } });
  const destinoX = -330 * s;
  const gatoX = ida * destinoX;

  const letras = Math.max(0, Math.min(NOME.length, Math.floor((f - DIGITA) / POR_LETRA) + 1));
  const cursorAceso = f >= parado || Math.floor(f / 8) % 2 === 0;

  const entrada = (desde: number) => interpolate(f, [desde, desde + ENTRADA], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const frase = entrada(FRASE_EM);
  const rodape = entrada(RODAPE_EM);

  // Pontilhado bem sutil: o tom da superfície escura sobre a argila, quase do mesmo brilho.
  const intensidade = useCallback(
    (x: number, y: number) => 0.18 + 0.12 * Math.sin((x + y) / (90 * s) - f * 0.06),
    [s, f],
  );

  const inicioTexto = width / 2 + destinoX + 70 * s + 44 * s;
  const corpoNome = 150 * s;

  return (
    <AbsoluteFill style={{ backgroundColor: paleta.base, overflow: "hidden" }}>
      <Pontilhado
        largura={width}
        altura={height}
        ponto={Math.round(8 * s)}
        cor={PALETAS.escuro.base}
        intensidade={intensidade}
        frame={f}
      />

      <Gato paleta={paleta} deslocamentoX={gatoX} placa={false} />

      <div
        style={{
          position: "absolute",
          left: inicioTexto,
          top: height / 2 - corpoNome * 0.62,
          height: corpoNome * 1.2,
          display: "flex",
          alignItems: "center",
          fontFamily: FONTE.titulo,
          fontWeight: 800,
          fontSize: corpoNome,
          letterSpacing: "-0.035em",
          lineHeight: 1,
          color: paleta.tinta,
          whiteSpace: "nowrap",
        }}
      >
        {NOME.slice(0, letras)}
        {f >= DIGITA - 2 && (
          <span
            style={{
              display: "inline-block",
              width: 12 * s,
              height: corpoNome * 0.8,
              marginLeft: 10 * s,
              borderRadius: 3 * s,
              backgroundColor: paleta.destaque,
              opacity: cursorAceso ? 1 : 0,
            }}
          />
        )}
      </div>

      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: height / 2 + 140 * s + (1 - frase) * 24 * s,
          textAlign: "center",
          fontFamily: FONTE.rotulo,
          fontWeight: 600,
          fontSize: (width > height ? 46 : 40) * s,
          color: paleta.tinta,
          opacity: frase,
        }}
      >
        {FRASE}
      </div>

      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: height / 2 + 222 * s + (1 - rodape) * 24 * s,
          textAlign: "center",
          fontFamily: FONTE.mono,
          fontWeight: 500,
          fontSize: 28 * s,
          color: paleta.destaque,
          opacity: rodape,
        }}
      >
        {RODAPE}
      </div>
    </AbsoluteFill>
  );
}
