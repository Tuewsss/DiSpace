import { Activity, FolderCheck, Zap, type LucideIcon } from "lucide-react";
import { tr } from "../lib/i18n";
import { stagger, useReveal } from "../lib/reveal";

function SectionTitle({ eyebrow, title, id }: { eyebrow?: string; title: string; id: string }) {
  const ref = useReveal<HTMLDivElement>();
  return (
    <div ref={ref} className="flex max-w-[640px] flex-col gap-3">
      {eyebrow && (
        <span className="reveal-item text-[15px] font-semibold text-destaque-texto" style={stagger(0)}>
          {eyebrow}
        </span>
      )}
      <h2 id={id} className="reveal-item titulo-secao text-balance" style={stagger(1)}>
        {title}
      </h2>
    </div>
  );
}

const REASONS: { icon: LucideIcon; iconColors: string; title: string; text: string }[] = [
  {
    icon: Zap,
    iconColors: "bg-selo-rosa-fundo text-destaque-texto",
    title: tr("Scan rápido de verdade", "Truly fast scans"),
    text: tr(
      "A varredura roda em paralelo, em Rust, usando todos os núcleos do processador. A tela continua leve enquanto ele trabalha.",
      "The scan runs in parallel, in Rust, using every core of your processor. The window stays responsive while it works.",
    ),
  },
  {
    icon: Activity,
    iconColors: "bg-selo-fundo text-selo-texto",
    title: tr("Progresso honesto", "Honest progress"),
    text: tr(
      "Nada de barra parada em 99%. Você vê quanto já foi lido e quando ele está só organizando os resultados.",
      "No progress bar frozen at 99%. You see how much has been read, and when it is just sorting the results.",
    ),
  },
  {
    icon: FolderCheck,
    iconColors: "bg-ocre-fundo text-ocre-texto",
    title: tr("Navegação que não se perde", "Navigation that never gets lost"),
    text: tr(
      "Atalhos e junctions do Windows não viram loop. Clicou numa pasta, você entra nela — e volta pelo caminho no topo.",
      "Windows shortcuts and junctions never turn into loops. Click a folder to go into it — and come back with the path at the top.",
    ),
  },
];

export function WhySection() {
  const cards = useReveal<HTMLDivElement>();
  return (
    <section aria-labelledby="por-que" className="bg-areia px-5 py-20 sm:px-8 sm:py-[88px]">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-9 sm:gap-10">
        <SectionTitle
          id="por-que"
          eyebrow={tr("Por que mais um analisador?", "Why another disk analyzer?")}
          title={tr("Porque os outros travam, se perdem e confundem.", "Because the others freeze, get lost and confuse you.")}
        />
        <div ref={cards} className="grid grid-cols-[repeat(auto-fit,minmax(min(280px,100%),1fr))] gap-4 sm:gap-5">
          {REASONS.map(({ icon: Icon, iconColors, title, text }, i) => (
            <article
              key={title}
              className="reveal-item cartao-vivo group flex flex-col gap-3 rounded-[20px] bg-papel-claro p-6 sm:p-7"
              style={stagger(i)}
            >
              <div
                className={`flex size-12 items-center justify-center rounded-[14px] transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110 ${iconColors}`}
              >
                <Icon size={24} strokeWidth={2} aria-hidden="true" />
              </div>
              <h3 className="m-0 text-[22px] leading-tight font-bold">{title}</h3>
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
    title: tr("Mapa de blocos claro", "A clear block map"),
    text: tr(
      "Quanto maior o bloco, mais espaço ocupa. Cores por tipo de arquivo, não aleatórias.",
      "The bigger the block, the more space it takes. Colors by file type, not at random.",
    ),
  },
  {
    color: "bg-cat-app-data",
    title: tr("Maiores arquivos", "Largest files"),
    text: tr(
      "Uma lista direta dos arquivos mais pesados dentro de qualquer pasta.",
      "A straight list of the heaviest files inside any folder.",
    ),
  },
  {
    color: "bg-cat-system",
    title: tr("Espaço por tipo", "Space by type"),
    text: tr(
      "Veja quanto vai para vídeos, jogos, instaladores e compactados.",
      "See how much goes to videos, games, installers and archives.",
    ),
  },
  {
    color: "bg-cat-document",
    title: tr("Lixeira segura", "Safe Recycle Bin"),
    text: tr(
      "Nada é apagado de vez. Tudo vai para a lixeira, sempre com confirmação.",
      "Nothing is deleted for good. Everything goes to the Recycle Bin, always after you confirm.",
    ),
  },
  {
    color: "bg-cat-archive",
    title: tr("Re-escanear só uma pasta", "Rescan just one folder"),
    text: tr(
      "Limpou algo? Atualize só aquela pasta, sem varrer o disco inteiro de novo.",
      "Cleaned something up? Refresh just that folder, without scanning the whole drive again.",
    ),
  },
  {
    color: "bg-cat-image",
    title: tr("Leve no seu PC", "Light on your PC"),
    text: tr(
      "Feito com Tauri: instalador pequeno e pouco uso de memória.",
      "Built with Tauri: a small installer and low memory use.",
    ),
  },
];

export function FeaturesSection() {
  const list = useReveal<HTMLUListElement>();
  return (
    <section
      id="recursos"
      aria-labelledby="recursos-titulo"
      className="mx-auto flex max-w-[1200px] flex-col gap-10 px-5 py-20 sm:gap-11 sm:px-8 sm:py-24"
    >
      <SectionTitle
        id="recursos-titulo"
        eyebrow={tr("Recursos", "Features")}
        title={tr("Tudo pra achar o que dá pra apagar.", "Everything you need to find what you can delete.")}
      />
      <ul
        ref={list}
        className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] gap-x-10 gap-y-8 p-0 sm:gap-y-9"
      >
        {FEATURES.map(({ color, title, text }, i) => (
          <li key={title} className="reveal-item group flex gap-4" style={stagger(i)}>
            <span
              aria-hidden="true"
              className={`mt-2 size-3 flex-none rounded transition-transform duration-300 group-hover:scale-150 group-hover:rotate-45 ${color}`}
            />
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
  {
    title: tr("Escolha o drive", "Pick a drive"),
    text: tr(
      "Selecione o SSD, HD ou uma pasta específica e clique em Escanear.",
      "Select your SSD, hard drive or a specific folder and click Escanear (Scan).",
    ),
  },
  {
    title: tr("Explore o mapa", "Explore the map"),
    text: tr(
      "Clique nos blocos pra entrar nas pastas e encontrar quem está pesando.",
      "Click the blocks to go into folders and find what is taking up space.",
    ),
  },
  {
    title: tr("Libere espaço", "Free up space"),
    text: tr(
      "Mande para a lixeira o que não precisa mais e veja o espaço voltar na hora.",
      "Send what you no longer need to the Recycle Bin and watch the space come back right away.",
    ),
  },
];

export function StepsSection() {
  const head = useReveal<HTMLHeadingElement>();
  const list = useReveal<HTMLOListElement>();
  return (
    <section id="como" aria-labelledby="como-titulo" className="bg-damasco px-5 py-20 sm:px-8 sm:py-24">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-10 sm:gap-11">
        <h2 ref={head} id="como-titulo" className="reveal-item titulo-secao text-balance text-passo-titulo">
          {tr("Três passos. Nenhum mistério.", "Three steps. No mystery.")}
        </h2>
        <ol ref={list} className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] gap-4 p-0 sm:gap-5">
          {STEPS.map(({ title, text }, i) => (
            <li
              key={title}
              className="reveal-item cartao-vivo group flex flex-col gap-2.5 rounded-[20px] bg-pessego p-6 sm:p-7"
              style={stagger(i)}
            >
              <span
                aria-hidden="true"
                className="font-mono text-[15px] text-passo-numero transition-transform duration-300 group-hover:translate-x-1"
              >
                {String(i + 1).padStart(2, "0")}
              </span>
              <h3 className="m-0 text-[22px] leading-tight font-bold text-passo-titulo">{title}</h3>
              <p className="m-0 text-passo-texto">{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
