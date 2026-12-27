import { AbsoluteFill, random } from "remotion";
import { tr } from "../../../site/src/lib/i18n";
import { formatGb, nodeAt } from "../../../site/src/lib/mockDisk";
import { squarify } from "../../../site/src/lib/squarify";
import { BlocoTreemap } from "../componentes/BlocoTreemap";
import { BLOCO, FONTE } from "../tema";
import { categoriaDe } from "./Treemap";
import { useCena, type PropsCena } from "./tipos";

/** Cena 9: blocos de treemap caindo para fora da tela, com o selo da Lixeira segura. */
export function Lixeira({ paleta, inicio, variante }: PropsCena) {
  const { local, largura, altura, s } = useCena(inicio);
  const pasta = nodeAt(["Downloads"]);
  const appData = nodeAt(["Users", "AppData"]);
  const nos = [...(pasta.children ?? []), ...(appData.children ?? [])].sort((a, b) => b.size - a.size);
  const margem = 28 * s;
  const rects = squarify(
    nos.map((n) => n.size),
    { x: margem, y: margem, w: largura - margem * 2, h: altura - margem * 2 },
  );
  const espaco = (BLOCO.espaco * s * 1.4) / 2;

  return (
    <AbsoluteFill style={{ backgroundColor: paleta.base, overflow: "hidden" }}>
      {nos.map((no, i) => {
        const r = rects[i];
        // Cada bloco solta num frame diferente e cai acelerando, girando um pouco.
        const solta = random(`solta-${i}-${variante}`) * 5;
        const tempo = Math.max(0, local - solta);
        const queda = tempo * tempo * 9 * s;
        const giro = tempo * (random(`giro-${i}`) - 0.5) * 6;
        return (
          <BlocoTreemap
            key={no.name}
            x={r.x + espaco}
            y={r.y + espaco + queda}
            w={r.w - espaco * 2}
            h={r.h - espaco * 2}
            giro={giro}
            cor={paleta.categoria[categoriaDe(no)]}
            tinta={paleta.tintaBloco}
            s={s}
            nome={no.name}
            tamanho={formatGb(no.size)}
          />
        );
      })}

      <div
        style={{
          position: "absolute",
          left: largura / 2,
          top: altura / 2 + 170 * s,
          transform: "translateX(-50%)",
          padding: `${16 * s}px ${30 * s}px`,
          borderRadius: 999,
          backgroundColor: paleta.seloFundo,
          color: paleta.seloTexto,
          fontFamily: FONTE.rotulo,
          fontWeight: 600,
          fontSize: (largura > altura ? 38 : 30) * s,
          whiteSpace: "nowrap",
        }}
      >
        {tr("Vai para a Lixeira, sempre com confirmação", "Goes to the Recycle Bin, always with confirmation")}
      </div>
    </AbsoluteFill>
  );
}
