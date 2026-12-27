import { AbsoluteFill, interpolate, random } from "remotion";
import { LOCALE, tr } from "../../../site/src/lib/i18n";
import { FONTE } from "../tema";
import { useCena, type PropsCena } from "./tipos";

const MILHAO = tr(" milhão", " million");
const MIL = tr(" mil", "K");

/** Números reais do README (C: do autor, build de release, cache quente: 4,7 a 5,5 s). */
const NUMEROS = [
  { alvo: 1_120_000, mostrar: (v: number) => (v >= 1_000_000 ? `${fmt(v / 1e6, 2)}${MILHAO}` : `${fmt(v / 1e3, 0)}${MIL}`), rotulo: tr("arquivos", "files") },
  { alvo: 223_000, mostrar: (v: number) => `${fmt(v / 1e3, 0)}${MIL}`, rotulo: tr("pastas", "folders") },
  { alvo: 442, mostrar: (v: number) => `${fmt(v, 0)} GiB`, rotulo: tr("lidos", "read") },
  { alvo: 4.7, mostrar: (v: number) => `${fmt(v, 1)} s`, rotulo: tr("para ler tudo", "to read it all") },
];

function fmt(v: number, casas: number): string {
  return v.toLocaleString(LOCALE, { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

/** Cena 3: colunas de dígitos subindo e os números da varredura contando até o valor real. */
export function Contagem({ paleta, inicio, duracao, variante }: PropsCena) {
  const { local, t, largura, altura, s } = useCena(inicio);
  const progresso = interpolate(local, [0, Math.max(1, duracao - 1)], [0.55, 1], {
    extrapolateRight: "clamp",
  });
  const corpoFundo = 34 * s;
  const colunas = Math.ceil(largura / (corpoFundo * 1.6));
  const linhasFundo = Math.ceil(altura / corpoFundo) + 2;

  // Dois números de cada lado do gato (o centro fica livre).
  const posicoes =
    largura > altura
      ? [
          { x: largura * 0.2, y: altura * 0.34 },
          { x: largura * 0.8, y: altura * 0.34 },
          { x: largura * 0.2, y: altura * 0.7 },
          { x: largura * 0.8, y: altura * 0.7 },
        ]
      : [
          { x: largura * 0.27, y: altura * 0.22 },
          { x: largura * 0.73, y: altura * 0.22 },
          { x: largura * 0.27, y: altura * 0.8 },
          { x: largura * 0.73, y: altura * 0.8 },
        ];

  return (
    <AbsoluteFill style={{ backgroundColor: paleta.base, overflow: "hidden" }}>
      {/* Fundo: colunas de dígitos subindo, cada uma numa velocidade. */}
      {Array.from({ length: colunas }, (_, c) => {
        const velocidade = (6 + random(`vel-${c}`) * 10) * s;
        const subida = (t * velocidade) % corpoFundo;
        return (
          <div
            key={c}
            style={{
              position: "absolute",
              left: c * corpoFundo * 1.6,
              top: -subida,
              fontFamily: FONTE.mono,
              fontWeight: 500,
              fontSize: corpoFundo,
              lineHeight: 1,
              color: paleta.tinta,
              opacity: 0.12,
              whiteSpace: "pre",
            }}
          >
            {Array.from({ length: linhasFundo }, (_, l) =>
              Math.floor(random(`d-${c}-${l + Math.floor((t * velocidade) / corpoFundo)}-${variante}`) * 10),
            ).join("\n")}
          </div>
        );
      })}

      {NUMEROS.map((n, i) => (
        <div
          key={n.rotulo}
          style={{
            position: "absolute",
            left: posicoes[i].x,
            top: posicoes[i].y,
            transform: "translate(-50%, -50%)",
            textAlign: "center",
            whiteSpace: "nowrap",
          }}
        >
          <div
            style={{
              fontFamily: FONTE.mono,
              fontWeight: 500,
              fontSize: (largura > altura ? 92 : 64) * s,
              lineHeight: 1,
              color: paleta.destaque,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {n.mostrar(n.alvo * progresso)}
          </div>
          <div
            style={{
              fontFamily: FONTE.rotulo,
              fontWeight: 600,
              fontSize: 34 * s,
              marginTop: 10 * s,
              color: paleta.tinta,
            }}
          >
            {n.rotulo}
          </div>
        </div>
      ))}
    </AbsoluteFill>
  );
}
