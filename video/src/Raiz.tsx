import { Composition, staticFile, type CalculateMetadataFunction } from "remotion";
import { DURACAO_TOTAL, FPS } from "./cortes";
import { EFEITOS } from "./sons";
import { Teaser, type PropsTeaser } from "./Teaser";

/** Descobre se a trilha e o efeito de corte estão em public/audio/. Sem eles, o vídeo sai mudo. */
async function existe(arquivo: string): Promise<boolean> {
  try {
    const resposta = await fetch(staticFile(arquivo), { method: "HEAD" });
    return resposta.ok;
  } catch {
    return false;
  }
}

const verAudio: CalculateMetadataFunction<PropsTeaser> = async ({ props }) => {
  const presentes = await Promise.all(EFEITOS.map((arquivo) => existe(`audio/${arquivo}`)));
  return {
    props: {
      ...props,
      temTrilha: await existe("audio/trilha.mp3"),
      efeitos: EFEITOS.filter((_, i) => presentes[i]),
    },
  };
};

const PADRAO: PropsTeaser = { temTrilha: false, efeitos: [] };

export function Raiz() {
  return (
    <>
      <Composition
        id="Teaser"
        component={Teaser}
        durationInFrames={DURACAO_TOTAL}
        fps={FPS}
        width={1920}
        height={1080}
        defaultProps={PADRAO}
        calculateMetadata={verAudio}
      />
      <Composition
        id="TeaserQuadrado"
        component={Teaser}
        durationInFrames={DURACAO_TOTAL}
        fps={FPS}
        width={1080}
        height={1080}
        defaultProps={PADRAO}
        calculateMetadata={verAudio}
      />
    </>
  );
}
