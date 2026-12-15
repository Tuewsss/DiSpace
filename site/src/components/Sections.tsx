import { Activity, FolderCheck, Zap, type LucideIcon } from "lucide-react";

function SectionTitle({ eyebrow, title, id }: { eyebrow?: string; title: string; id: string }) {
  return (
    <div className="flex max-w-[640px] flex-col gap-3">
      {eyebrow && <span className="text-[15px] font-semibold text-destaque-texto">{eyebrow}</span>}
      <h2 id={id} className="titulo-secao">
        {title}
      </h2>
    </div>
  );
}

const REASONS: { icon: LucideIcon; iconColors: string; title: string; text: string }[] = [
  {
    icon: Zap,
    iconColors: "bg-selo-rosa-fundo text-destaque-texto",
    title: "Scan rápido de verdade",
    text: "A varredura roda em paralelo, em Rust, usando todos os núcleos do processador. A tela continua leve enquanto ele trabalha.",
  },
  {
    icon: Activity,
    iconColors: "bg-selo-fundo text-selo-texto",
    title: "Progresso honesto",
    text: "Nada de barra parada em 99%. Você vê quanto já foi lido e quando ele está só organizando os resultados.",
  },
  {
    icon: FolderCheck,
    iconColors: "bg-ocre-fundo text-ocre-texto",
    title: "Navegação que não se perde",
    text: "Atalhos e junctions do Windows não viram loop. Clicou numa pasta, você entra nela — e volta pelo caminho no topo.",
  },
];

export function WhySection() {
  return (
    <section aria-labelledby="por-que" className="bg-areia px-5 py-[88px] sm:px-8">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-10">
        <SectionTitle id="por-que" eyebrow="Por que mais um analisador?" title="Porque os outros travam, se perdem e confundem." />
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(280px,100%),1fr))] gap-5">
          {REASONS.map(({ icon: Icon, iconColors, title, text }) => (
            <article key={title} className="flex flex-col gap-3 rounded-[20px] bg-papel-claro p-7">
              <div className={`flex size-12 items-center justify-center rounded-[14px] ${iconColors}`}>
                <Icon size={24} strokeWidth={2} aria-hidden="true" />
              </div>
              <h3 className="m-0 text-[22px] font-bold">{title}</h3>
              <p className="m-0 text-argila-media">{text}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

const FEATURES: { color: string; title: string; text: string }[] = [
  {
    color: "bg-cat-video",
    title: "Mapa de blocos claro",
    text: "Quanto maior o bloco, mais espaço ocupa. Cores por tipo de arquivo, não aleatórias.",
  },
  {
    color: "bg-cat-app-data",
    title: "Maiores arquivos",
    text: "Uma lista direta dos arquivos mais pesados dentro de qualquer pasta.",
  },
  {
    color: "bg-cat-system",
    title: "Espaço por tipo",
    text: "Veja quanto vai para vídeos, jogos, instaladores e compactados.",
  },
  {
    color: "bg-cat-document",
    title: "Lixeira segura",
    text: "Nada é apagado de vez. Tudo vai para a lixeira, sempre com confirmação.",
  },
  {
    color: "bg-cat-archive",
    title: "Re-escanear só uma pasta",
    text: "Limpou algo? Atualize só aquela pasta, sem varrer o disco inteiro de novo.",
  },
  {
    color: "bg-cat-image",
    title: "Leve no seu PC",
    text: "Feito com Tauri: instalador pequeno e pouco uso de memória.",
  },
];

export function FeaturesSection() {
  return (
    <section
      id="recursos"
      aria-labelledby="recursos-titulo"
      className="mx-auto flex max-w-[1200px] flex-col gap-11 px-5 py-24 sm:px-8"
    >
      <SectionTitle id="recursos-titulo" eyebrow="Recursos" title="Tudo pra achar o que dá pra apagar." />
      <ul className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] gap-x-10 gap-y-9 p-0">
        {FEATURES.map(({ color, title, text }) => (
          <li key={title} className="flex gap-4">
            <span aria-hidden="true" className={`mt-2 size-3 flex-none rounded ${color}`} />
            <div>
              <h3 className="m-0 mb-1 font-sans text-[19px] font-semibold">{title}</h3>
              <p className="m-0 text-argila-media">{text}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

const STEPS: { title: string; text: string }[] = [
  { title: "Escolha o drive", text: "Selecione o SSD, HD ou uma pasta específica e clique em Escanear." },
  { title: "Explore o mapa", text: "Clique nos blocos pra entrar nas pastas e encontrar quem está pesando." },
  { title: "Libere espaço", text: "Mande para a lixeira o que não precisa mais e veja o espaço voltar na hora." },
];

export function StepsSection() {
  return (
    <section id="como" aria-labelledby="como-titulo" className="bg-damasco px-5 py-24 sm:px-8">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-11">
        <h2 id="como-titulo" className="titulo-secao text-botao-claro-texto">
          Três passos. Nenhum mistério.
        </h2>
        <ol className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] gap-5 p-0">
          {STEPS.map(({ title, text }, i) => (
            <li key={title} className="flex flex-col gap-2.5 rounded-[20px] bg-pessego p-7">
              <span aria-hidden="true" className="font-mono text-[15px] text-passo-numero">
                {String(i + 1).padStart(2, "0")}
              </span>
              <h3 className="m-0 text-[22px] font-bold text-botao-claro-texto">{title}</h3>
              <p className="m-0 text-passo-texto">{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
