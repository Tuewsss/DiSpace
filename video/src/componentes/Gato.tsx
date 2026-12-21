import { Img, useVideoConfig } from "remotion";
import logoMarrom from "../../../src/assets/logo.svg";
import logoCreme from "../../../src/assets/logo-creme.svg";
import { escala, GATO, type Paleta } from "../tema";

interface Props {
  paleta: Paleta;
  /** Deslocamento horizontal em px (só o encerramento usa). */
  deslocamentoX?: number;
  /** Placa arredondada da cor do fundo atrás do gato, para ele não se misturar com a cena. */
  placa?: boolean;
}

/**
 * O gato do DiSpace, travado no centro exato da tela. Marrom em fundo claro, creme em fundo
 * escuro ou terracota. O tamanho só depende da resolução, nunca do frame.
 */
export function Gato({ paleta, deslocamentoX = 0, placa = true }: Props) {
  const { width, height } = useVideoConfig();
  const s = escala(width, height);
  const tamanho = GATO.tamanho * s;
  const margem = 26 * s;
  const caixa = tamanho + margem * 2;

  return (
    <div
      style={{
        position: "absolute",
        left: width / 2 - caixa / 2 + deslocamentoX,
        top: height / 2 - caixa / 2,
        width: caixa,
        height: caixa,
        borderRadius: GATO.raioPlaca * s,
        backgroundColor: placa ? paleta.base : "transparent",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Img
        src={paleta.gato === "marrom" ? logoMarrom : logoCreme}
        style={{ width: tamanho, height: tamanho, display: "block" }}
      />
    </div>
  );
}
