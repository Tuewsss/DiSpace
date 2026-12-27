import { AppWindow, Archive, Gamepad2, Monitor, Store, type LucideIcon } from "lucide-react";
import { AbsoluteFill } from "remotion";
import { tr } from "../../../site/src/lib/i18n";
import { FONTE } from "../tema";
import { useCena, type PropsCena } from "./tipos";

/** O que o app reconhece. Só ícones genéricos, nenhuma marca. */
const ITENS: { icone: LucideIcon; rotulo: string }[] = [
  { icone: Gamepad2, rotulo: tr("Jogos", "Games") },
  { icone: AppWindow, rotulo: "Apps" },
  { icone: Store, rotulo: "Launchers" },
  { icone: Monitor, rotulo: "Windows" },
  { icone: Archive, rotulo: "Caches" },
];

/** Cena 5: cartões arredondados orbitando o gato. */
export function Jogos({ paleta, inicio, variante }: PropsCena) {
  const { t, largura, altura, s } = useCena(inicio);
  const rx = (largura > altura ? 620 : 360) * s;
  const ry = 330 * s;

  return (
    <AbsoluteFill style={{ backgroundColor: paleta.base, overflow: "hidden" }}>
      {ITENS.map(({ icone: Icone, rotulo }, i) => {
        const angulo = (i / ITENS.length) * Math.PI * 2 + t * 0.045 + variante * 0.3;
        const x = largura / 2 + Math.cos(angulo) * rx;
        const y = altura / 2 + Math.sin(angulo) * ry;
        return (
          <div
            key={rotulo}
            style={{
              position: "absolute",
              left: x,
              top: y,
              transform: "translate(-50%, -50%)",
              display: "flex",
              alignItems: "center",
              gap: 18 * s,
              padding: `${22 * s}px ${32 * s}px`,
              borderRadius: 28 * s,
              backgroundColor: paleta.cartao,
              color: paleta.tinta,
              fontFamily: FONTE.rotulo,
              fontWeight: 600,
              fontSize: 40 * s,
              whiteSpace: "nowrap",
            }}
          >
            <Icone size={52 * s} strokeWidth={2.2} color={paleta.destaque} />
            {rotulo}
          </div>
        );
      })}
    </AbsoluteFill>
  );
}
