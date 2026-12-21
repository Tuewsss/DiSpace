import { AbsoluteFill } from "remotion";
import { formatGb, MOCK_ROOT, type MockNode } from "../../../site/src/lib/mockDisk";
import { squarify, type Rect } from "../../../site/src/lib/squarify";
import { BlocoTreemap } from "../componentes/BlocoTreemap";
import { BLOCO, type Categoria, type Paleta } from "../tema";
import { useCena, type PropsCena } from "./tipos";

/** O mockDisk tem um tom a mais (appDataLight); no vídeo ele vira "Apps e dados". */
export function categoriaDe(no: MockNode): Categoria {
  return no.category === "appDataLight" ? "appData" : no.category;
}

/** Valores que respiram devagar com o frame, devolvidos já em ordem decrescente (o squarify pede). */
function respirar(nos: MockNode[], t: number, semente: number) {
  return nos
    .map((no, i) => ({ no, valor: no.size * (1 + 0.22 * Math.sin(t * 0.11 + i * 1.7 + semente)) }))
    .sort((a, b) => b.valor - a.valor);
}

function recuar(r: Rect, d: number): Rect {
  return { x: r.x + d, y: r.y + d, w: Math.max(0, r.w - d * 2), h: Math.max(0, r.h - d * 2) };
}

interface PropsMapa {
  area: Rect;
  t: number;
  s: number;
  paleta: Paleta;
  semente: number;
  nos?: MockNode[];
}

/** O mapa de blocos do app, com um nível de filhos dentro dos blocos grandes. */
export function MapaTreemap({ area, t, s, paleta, semente, nos = MOCK_ROOT.children ?? [] }: PropsMapa) {
  const itens = respirar(nos, t, semente);
  const rects = squarify(
    itens.map((i) => i.valor),
    area,
  );
  const espaco = BLOCO.espaco * s * 1.4;
  const espacoInterno = BLOCO.espacoInterno * s * 1.4;
  const cabecalho = 46 * s;

  return (
    <>
      {itens.map(({ no, valor }, i) => {
        const r = recuar(rects[i], espaco / 2);
        const filhos = no.children ?? [];
        const temFilhos = filhos.length > 1 && r.w > 260 * s && r.h > 200 * s;
        const dentro = { x: r.x + 8 * s, y: r.y + cabecalho, w: r.w - 16 * s, h: r.h - cabecalho - 8 * s };
        const subItens = temFilhos ? respirar(filhos, t, semente + i) : [];
        const subRects = temFilhos ? squarify(subItens.map((f) => f.valor), dentro) : [];
        return (
          <div key={no.name}>
            <BlocoTreemap
              {...r}
              cor={paleta.categoria[categoriaDe(no)]}
              tinta={paleta.tintaBloco}
              s={s}
              nome={no.name}
              tamanho={formatGb(valor)}
            />
            {subItens.map(({ no: filho, valor: v }, j) => (
              <BlocoTreemap
                key={filho.name}
                {...recuar(subRects[j], espacoInterno / 2)}
                interno
                cor={`color-mix(in srgb, ${paleta.categoria[categoriaDe(filho)]} 65%, ${paleta.netos})`}
                tinta={paleta.tintaBloco}
                s={s}
                nome={filho.name}
                tamanho={formatGb(v)}
              />
            ))}
          </div>
        );
      })}
    </>
  );
}

/** Cena 1: o treemap vivo, com os dados do disco de exemplo do site. */
export function Treemap({ paleta, inicio, variante }: PropsCena) {
  const { t, largura, altura, s } = useCena(inicio);
  const margem = 28 * s;
  return (
    <AbsoluteFill style={{ backgroundColor: paleta.base }}>
      <MapaTreemap
        area={{ x: margem, y: margem, w: largura - margem * 2, h: altura - margem * 2 }}
        t={t}
        s={s}
        paleta={paleta}
        semente={variante}
      />
    </AbsoluteFill>
  );
}
