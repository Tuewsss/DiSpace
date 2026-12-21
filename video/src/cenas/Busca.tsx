import { Search } from "lucide-react";
import { AbsoluteFill } from "remotion";
import { formatGb, MOCK_ROOT, type MockNode } from "../../../site/src/lib/mockDisk";
import { FONTE } from "../tema";
import { useCena, type PropsCena } from "./tipos";

/** Arquivos do disco de exemplo, com o tamanho. */
function arquivos(): { nome: string; tamanho: string }[] {
  const lista: { nome: string; tamanho: string }[] = [];
  const visitar = (no: MockNode) => {
    for (const filho of no.children ?? []) {
      if (filho.kind === "file") lista.push({ nome: filho.name, tamanho: formatGb(filho.size) });
      visitar(filho);
    }
  };
  visitar(MOCK_ROOT);
  return lista;
}

const TERMO = "mp4";
/** Só os arquivos que a busca acharia, como no app. */
const ARQUIVOS = arquivos().filter((a) => a.nome.toLowerCase().includes(TERMO));

/** Cena 10: a caixa de busca do app (Ctrl+F) e nomes de arquivos passando rápido por baixo. */
export function Busca({ paleta, inicio }: PropsCena) {
  const { local, t, largura, altura, s } = useCena(inicio);
  const larguraCaixa = Math.min(900 * s, largura - 120 * s);
  const linha = 58 * s;
  const digitado = TERMO.slice(0, Math.min(TERMO.length, local + 1));
  const topoLista = altura / 2 + 130 * s;

  return (
    <AbsoluteFill style={{ backgroundColor: paleta.base, overflow: "hidden" }}>
      {/* Caixa de busca acima do gato. */}
      <div
        style={{
          position: "absolute",
          left: largura / 2 - larguraCaixa / 2,
          top: altura / 2 - 250 * s,
          width: larguraCaixa,
          height: 96 * s,
          boxSizing: "border-box",
          display: "flex",
          alignItems: "center",
          gap: 20 * s,
          padding: `0 ${28 * s}px`,
          borderRadius: 24 * s,
          backgroundColor: paleta.cartao,
          border: `${3 * s}px solid ${paleta.destaque}`,
          color: paleta.tinta,
        }}
      >
        <Search size={42 * s} strokeWidth={2.4} color={paleta.destaque} />
        <span style={{ flex: 1, fontFamily: FONTE.mono, fontWeight: 500, fontSize: 40 * s }}>
          {digitado}
          <span style={{ color: paleta.destaque }}>|</span>
        </span>
        <span
          style={{
            fontFamily: FONTE.mono,
            fontWeight: 500,
            fontSize: 28 * s,
            padding: `${6 * s}px ${14 * s}px`,
            borderRadius: 10 * s,
            backgroundColor: paleta.base,
          }}
        >
          Ctrl+F
        </span>
      </div>

      {/* Resultados passando rápido, abaixo do gato. */}
      <div
        style={{
          position: "absolute",
          left: largura / 2 - larguraCaixa / 2,
          top: topoLista,
          width: larguraCaixa,
          height: altura - topoLista,
          overflow: "hidden",
        }}
      >
        {Array.from({ length: Math.ceil((altura - topoLista) / linha) + 1 }, (_, i) => {
          const indice = i + Math.floor(t * 0.9);
          const item = ARQUIVOS[indice % ARQUIVOS.length];
          const sobe = ((t * 0.9) % 1) * linha;
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                top: i * linha - sobe,
                left: 0,
                right: 0,
                height: linha,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                fontSize: 34 * s,
                color: paleta.tinta,
              }}
            >
              <span style={{ fontFamily: FONTE.rotulo, fontWeight: 600 }}>
                {item.nome.slice(0, item.nome.toLowerCase().indexOf(TERMO))}
                <span style={{ color: paleta.destaque }}>{TERMO}</span>
                {item.nome.slice(item.nome.toLowerCase().indexOf(TERMO) + TERMO.length)}
              </span>
              <span style={{ fontFamily: FONTE.mono, fontWeight: 500, color: paleta.tintaSuave }}>{item.tamanho}</span>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
}
