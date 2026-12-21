import type { ComponentType } from "react";
import { AbsoluteFill, Audio, interpolate, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { CORTES, inicioEncerramento, inicios, type Cena } from "./cortes";
import { sons } from "./sons";
import { PALETAS } from "./tema";
import { Gato } from "./componentes/Gato";
import type { PropsCena } from "./cenas/tipos";
import { Busca } from "./cenas/Busca";
import { Categorias } from "./cenas/Categorias";
import { Contagem } from "./cenas/Contagem";
import { Encerramento } from "./cenas/Encerramento";
import { Jogos } from "./cenas/Jogos";
import { Letras } from "./cenas/Letras";
import { Lixeira } from "./cenas/Lixeira";
import { MeioTomOndas } from "./cenas/MeioTomOndas";
import { Pastas } from "./cenas/Pastas";
import { PontilhadoVortice } from "./cenas/PontilhadoVortice";
import { SemTravar } from "./cenas/SemTravar";
import { Treemap } from "./cenas/Treemap";
import { Tunel } from "./cenas/Tunel";

export interface PropsTeaser extends Record<string, unknown> {
  temTrilha: boolean;
  /** Efeitos que existem em public/audio/ (os outros são ignorados). */
  efeitos: string[];
}

const CENAS: Record<Cena, ComponentType<PropsCena>> = {
  treemap: Treemap,
  pastas: Pastas,
  contagem: Contagem,
  categorias: Categorias,
  jogos: Jogos,
  pontilhado: PontilhadoVortice,
  meioTom: MeioTomOndas,
  letras: Letras,
  lixeira: Lixeira,
  busca: Busca,
  tunel: Tunel,
  semTravar: SemTravar,
};

/**
 * Composição principal: as cenas em cortes secos (cada Sequence começa onde a anterior termina,
 * sem nenhuma transição), o gato parado no centro por cima de todas e o encerramento no fim.
 */
export function Teaser({ temTrilha, efeitos }: PropsTeaser) {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const comeco = inicios();
  const fim = inicioEncerramento();

  // O gato fica fora das Sequences: é um elemento só, no mesmo lugar, até o encerramento.
  const atual = CORTES.findIndex((_, i) => frame >= comeco[i] && frame < comeco[i] + CORTES[i].frames);
  const paletaAtual = atual >= 0 ? PALETAS[CORTES[atual].fundo] : null;

  return (
    <AbsoluteFill style={{ backgroundColor: PALETAS.argila.base }}>
      {CORTES.map((corte, i) => {
        const Componente = CENAS[corte.cena];
        return (
          <Sequence key={i} from={comeco[i]} durationInFrames={corte.frames} name={`${i + 1}. ${corte.cena}`}>
            <Componente paleta={PALETAS[corte.fundo]} inicio={comeco[i]} duracao={corte.frames} variante={i} />
          </Sequence>
        );
      })}

      {paletaAtual !== null && <Gato paleta={paletaAtual} />}

      <Sequence from={fim} name="Encerramento">
        <Encerramento duracao={durationInFrames - fim} />
      </Sequence>

      {sons()
        .filter((som) => efeitos.includes(som.arquivo))
        .map((som, i) => (
          <Sequence key={i} from={som.frame} layout="none" name={`som: ${som.nome}`}>
            <Audio src={staticFile(`audio/${som.arquivo}`)} volume={som.volume} />
          </Sequence>
        ))}

      {temTrilha && (
        <Audio
          src={staticFile("audio/trilha.mp3")}
          volume={(f) =>
            interpolate(f, [durationInFrames - 10, durationInFrames - 1], [1, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            })
          }
        />
      )}
    </AbsoluteFill>
  );
}
