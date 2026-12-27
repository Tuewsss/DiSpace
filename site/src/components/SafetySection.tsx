import { ShieldCheck } from "lucide-react";
import { tr } from "../lib/i18n";
import { stagger, useReveal } from "../lib/reveal";
import { SAFETY, type Safety } from "../lib/safety";
import { Snow } from "./Snow";

const LEVELS: { id: Safety; text: string; examples: string }[] = [
  {
    id: "safe",
    text: tr("Caches que os programas recriam sozinhos.", "Caches that programs recreate on their own."),
    examples: tr("Cache do navegador, arquivos temporários", "Browser cache, temporary files"),
  },
  {
    id: "caution",
    text: tr("Dá pra apagar, mas leia o aviso antes de decidir.", "You can delete it, but read the notice before you decide."),
    examples: tr("Jogos e programas: o melhor é desinstalar", "Games and programs: uninstalling is best"),
  },
  {
    id: "keep",
    text: tr(
      "Partes do Windows são protegidas e não podem ser movidas.",
      "Parts of Windows are protected and can't be moved.",
    ),
    examples: tr("System32, arquivo de paginação", "System32, page file"),
  },
];

/** "É seguro apagar?": as três marcações que o app dá ao que reconhece. */
export function SafetySection() {
  const head = useReveal<HTMLDivElement>();
  const cards = useReveal<HTMLUListElement>();
  const note = useReveal<HTMLParagraphElement>();
  return (
    <section aria-labelledby="seguro-titulo" className="relative isolate bg-areia py-14 sm:py-24">
      <Snow />
      <div className="mx-auto flex max-w-[1200px] flex-col gap-7 px-5 sm:gap-11 sm:px-8">
        <div ref={head} className="flex max-w-[640px] flex-col gap-3">
          <span className="reveal-item text-[15px] font-semibold text-destaque-texto" style={stagger(0)}>
            {tr("É seguro apagar?", "Is it safe to delete?")}
          </span>
          <h2 id="seguro-titulo" className="reveal-item titulo-secao text-balance" style={stagger(1)}>
            {tr("O DiSpace avisa antes.", "DiSpace tells you first.")}
          </h2>
        </div>
        <ul
          ref={cards}
          className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(min(280px,100%),1fr))] gap-3 p-0 sm:gap-5"
        >
          {LEVELS.map(({ id, text, examples }, i) => {
            const { icon: Icon, label, background, text: color } = SAFETY[id];
            return (
              <li
                key={id}
                data-neve
                className={`reveal-item flex flex-col gap-2 rounded-[18px] p-5 sm:gap-3 sm:rounded-[20px] sm:p-7 ${background}`}
                style={stagger(i)}
              >
                <div className={`flex items-center gap-2.5 ${color}`}>
                  <Icon size={24} strokeWidth={2.25} aria-hidden="true" className="flex-none" />
                  <h3 className="m-0 text-[20px] leading-tight font-bold sm:text-[24px]">{label}</h3>
                </div>
                <p className="m-0 text-[15px] leading-snug sm:text-[17px] sm:leading-[1.6]">{text}</p>
                <p className="m-0 mt-auto text-[13px] leading-snug text-argila-media sm:text-sm">{examples}</p>
              </li>
            );
          })}
        </ul>
        <p ref={note} className="reveal-item m-0 flex items-start gap-2.5 text-[15px] text-argila-media sm:text-[17px]">
          <ShieldCheck size={20} strokeWidth={2} aria-hidden="true" className="mt-0.5 flex-none text-destaque-texto sm:mt-1" />
          {tr(
            "A análise acontece no seu computador. Antes de apagar, você sempre confirma.",
            "The scan happens on your computer. Before anything is deleted, you always confirm.",
          )}
        </p>
      </div>
    </section>
  );
}
