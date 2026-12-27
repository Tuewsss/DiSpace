import { Activity, FolderCheck, Zap, type LucideIcon } from "lucide-react";
import { tr } from "../lib/i18n";
import { stagger, useReveal } from "../lib/reveal";
import { Snow } from "./Snow";

export function SectionTitle({ eyebrow, title, id }: { eyebrow?: string; title: string; id: string }) {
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

/** `short` is the phone version of `text`: one line, same idea. */
const REASONS: { icon: LucideIcon; iconColors: string; title: string; text: string; short: string }[] = [
  {
    icon: Zap,
    iconColors: "bg-selo-rosa-fundo text-destaque-texto",
    title: tr("Scan rápido de verdade", "Truly fast scans"),
    text: tr(
      "A varredura roda em paralelo, em Rust, usando todos os núcleos do processador. A tela continua leve enquanto ele trabalha.",
      "The scan runs in parallel, in Rust, using every core of your processor. The window stays responsive while it works.",
    ),
    short: tr("Usa todos os núcleos do processador.", "Uses every core of your processor."),
  },
  {
    icon: Activity,
    iconColors: "bg-selo-fundo text-selo-texto",
    title: tr("Progresso honesto", "Honest progress"),
    text: tr(
      "Nada de barra parada em 99%. Você vê quanto já foi lido e quando ele está só organizando os resultados.",
      "No progress bar frozen at 99%. You see how much has been read, and when it is just sorting the results.",
    ),
    short: tr("Nada de barra parada em 99%.", "No progress bar frozen at 99%."),
  },
  {
    icon: FolderCheck,
    iconColors: "bg-ocre-fundo text-ocre-texto",
    title: tr("Navegação que não se perde", "Navigation that never gets lost"),
    text: tr(
      "Atalhos e junctions do Windows não viram loop. Clicou numa pasta, você entra nela — e volta pelo caminho no topo.",
      "Windows shortcuts and junctions never turn into loops. Click a folder to go into it — and come back with the path at the top.",
    ),
    short: tr("Atalhos do Windows não viram loop.", "Windows shortcuts never turn into loops."),
  },
];

export function WhySection() {
  const cards = useReveal<HTMLDivElement>();
  return (
    <section aria-labelledby="por-que" className="relative isolate bg-areia py-14 sm:py-[88px]">
      <Snow />
      <div className="mx-auto flex max-w-[1200px] flex-col gap-7 px-5 sm:gap-10 sm:px-8">
        <SectionTitle
          id="por-que"
          eyebrow={tr("Por que mais um analisador?", "Why another disk analyzer?")}
          title={tr("Porque os outros travam, se perdem e confundem.", "Because the others freeze, get lost and confuse you.")}
        />
        {/* Phone: compact rows (icon beside the text); from sm up, the full cards. */}
        <div ref={cards} className="grid grid-cols-[repeat(auto-fit,minmax(min(280px,100%),1fr))] gap-3 sm:gap-5">
          {REASONS.map(({ icon: Icon, iconColors, title, text, short }, i) => (
            <article
              key={title}
              data-neve
              className="reveal-item cartao-vivo group flex items-center gap-4 rounded-[18px] bg-papel-claro p-4 sm:flex-col sm:items-start sm:gap-3 sm:rounded-[20px] sm:p-7"
              style={stagger(i)}
            >
              <div
                className={`flex size-11 flex-none items-center justify-center rounded-[14px] transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110 sm:size-12 ${iconColors}`}
              >
                <Icon size={22} strokeWidth={2} aria-hidden="true" />
              </div>
              <div className="flex min-w-0 flex-col gap-0.5 sm:gap-3">
                <h3 className="m-0 text-[17px] leading-tight font-bold sm:text-[22px]">{title}</h3>
                <p className="m-0 text-[15px] leading-snug text-argila-media sm:hidden">{short}</p>
                <p className="m-0 text-argila-media max-sm:hidden">{text}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

const FEATURES: { color: string; title: string; text: string }[] = [
  {
    color: "bg-cat-system",
    title: tr("Limpar caches", "Clean caches"),
    text: tr(
      "Os seguros já vêm marcados. Tudo vai para a lixeira.",
      "The safe ones come already selected. Everything goes to the Recycle Bin.",
    ),
  },
  {
    color: "bg-cat-document",
    title: tr("Desinstalar", "Uninstall"),
    text: tr(
      "Abre o desinstalador oficial e acompanha quanto falta.",
      "Opens the official uninstaller and tracks how much is left.",
    ),
  },
  {
    color: "bg-terracota",
    title: tr("Duplicados e arquivos velhos", "Duplicates and old files"),
    text: tr(
      "Ache cópias e arquivos grandes parados há mais de um ano.",
      "Find copies and big files untouched for over a year.",
    ),
  },
  {
    color: "bg-cat-image",
    title: tr("Busca por nome", "Search by name"),
    text: tr(
      "Ctrl+F acha qualquer arquivo ou pasta da análise.",
      "Ctrl+F finds any file or folder in the scan.",
    ),
  },
  {
    color: "bg-cat-video",
    title: tr("Lixeira segura", "Safe Recycle Bin"),
    text: tr(
      "Nada é apagado de vez. Tudo vai para a lixeira, sempre com confirmação.",
      "Nothing is deleted for good. Everything goes to the Recycle Bin, always after you confirm.",
    ),
  },
  {
    color: "bg-cat-app-data",
    title: tr("3 idiomas", "3 languages"),
    text: tr(
      "O app fala português, inglês e espanhol, e você troca sem reiniciar.",
      "The app speaks Portuguese, English and Spanish, and you can switch without restarting.",
    ),
  },
];

export function FeaturesSection() {
  const list = useReveal<HTMLUListElement>();
  return (
    <section
      id="recursos"
      aria-labelledby="recursos-titulo"
      className="relative isolate py-14 sm:py-24"
    >
      <Snow />
      <div className="mx-auto flex max-w-[1200px] flex-col gap-7 px-5 sm:gap-11 sm:px-8">
        <SectionTitle
          id="recursos-titulo"
          eyebrow={tr("Recursos", "Features")}
          title={tr("Tudo pra achar o que dá pra apagar.", "Everything you need to find what you can delete.")}
        />
        {/* Phone: two columns of titles only, each a small tile; from sm up, title and description. */}
        <ul
          ref={list}
          className="m-0 grid list-none grid-cols-2 gap-2.5 p-0 sm:grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] sm:gap-x-10 sm:gap-y-9"
        >
          {FEATURES.map(({ color, title, text }, i) => (
            <li
              key={title}
              className="reveal-item group relative flex items-center gap-2.5 rounded-[14px] bg-papel-claro px-3 py-3 sm:items-start sm:gap-4 sm:rounded-none sm:bg-transparent sm:p-0"
              style={stagger(i)}
            >
              {/* Só no celular o item é um cartão, então só lá a neve se junta em cima dele. */}
              <span data-neve aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[14px] sm:hidden" />
              <span
                aria-hidden="true"
                className={`size-3 flex-none rounded transition-transform duration-300 group-hover:scale-150 group-hover:rotate-45 sm:mt-2 ${color}`}
              />
              <div className="min-w-0">
                <h3 className="m-0 font-sans text-[14px] leading-snug font-semibold sm:mb-1 sm:text-[19px]">{title}</h3>
                <p className="m-0 text-argila-media max-sm:hidden">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const STEPS: { title: string; text: string }[] = [
  {
    title: tr("Escolha o drive", "Pick a drive"),
    text: tr(
      "Selecione o SSD, HD ou uma pasta específica e clique em Escanear.",
      "Select your SSD, hard drive or a specific folder and click Scan.",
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
      "Limpe os caches, desinstale o que não usa e mande o resto para a lixeira.",
      "Clean caches, uninstall what you don't use and send the rest to the Recycle Bin.",
    ),
  },
];

export function StepsSection() {
  const head = useReveal<HTMLHeadingElement>();
  const list = useReveal<HTMLOListElement>();
  return (
    <section id="como" aria-labelledby="como-titulo" className="relative isolate bg-damasco py-14 sm:py-24">
      <Snow />
      <div className="mx-auto flex max-w-[1200px] flex-col gap-7 px-5 sm:gap-11 sm:px-8">
        <h2 ref={head} id="como-titulo" className="reveal-item titulo-secao text-balance text-passo-titulo">
          {tr("Três passos. Nenhum mistério.", "Three steps. No mystery.")}
        </h2>
        {/* Phone: a row that scrolls sideways, the next card peeking in; from sm up, the grid. */}
        <ol
          ref={list}
          className="-mx-5 my-0 flex list-none snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:m-0 sm:grid sm:grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] sm:gap-5 sm:overflow-visible sm:p-0 [&::-webkit-scrollbar]:hidden"
        >
          {STEPS.map(({ title, text }, i) => (
            <li
              key={title}
              data-neve
              className="reveal-item cartao-vivo group flex w-[78%] flex-none snap-start flex-col gap-2 rounded-[18px] bg-pessego p-5 sm:w-auto sm:gap-2.5 sm:rounded-[20px] sm:p-7"
              style={stagger(i)}
            >
              <span
                aria-hidden="true"
                className="font-mono text-[15px] text-passo-numero transition-transform duration-300 group-hover:translate-x-1"
              >
                {String(i + 1).padStart(2, "0")}
              </span>
              <h3 className="m-0 text-[19px] leading-tight font-bold text-passo-titulo sm:text-[22px]">{title}</h3>
              <p className="m-0 text-[15px] leading-snug text-passo-texto sm:text-[17px] sm:leading-[1.6]">{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
