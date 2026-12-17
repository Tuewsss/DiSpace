import type { ReactNode } from "react";
import { PAGES } from "../lib/links";
import { stagger, useReveal } from "../lib/reveal";

const QUESTIONS: { q: string; a: ReactNode }[] = [
  {
    q: "O DiSpace é gratuito?",
    a: (
      <>
        Sim. É gratuito, sem anúncios e de código aberto, sob a licença MIT. Você pode ler todo o código no GitHub.
      </>
    ),
  },
  {
    q: "Ele pode apagar meus arquivos sozinho?",
    a: (
      <>
        Não. O DiSpace só mexe em um arquivo quando você pede, e mesmo assim só move para a Lixeira do Windows, depois
        de uma confirmação que mostra o caminho e o tamanho. Ele nunca apaga nada de forma permanente: dá para
        restaurar pela Lixeira.
      </>
    ),
  },
  {
    q: "Preciso rodar como administrador?",
    a: (
      <>
        Não. Sem permissão de administrador, algumas pastas protegidas do sistema não podem ser lidas. Elas aparecem
        como “sem acesso” e são contadas no rodapé do resultado, para você saber o que ficou de fora.
      </>
    ),
  },
  {
    q: "Por que o Windows mostra um aviso ao instalar?",
    a: (
      <>
        O instalador ainda não tem assinatura digital, que é paga. Sem ela, o SmartScreen avisa sobre qualquer
        programa novo. Clique em “Mais informações” e depois em “Executar assim mesmo”.{" "}
        <a href={`${PAGES.docs}#instalacao`}>Veja o passo a passo</a>.
      </>
    ),
  },
  {
    q: "O DiSpace envia meus dados para algum lugar?",
    a: (
      <>
        Não. O escaneamento acontece todo no seu computador e funciona sem internet. Não há conta, anúncios nem
        telemetria. A única conexão é ao GitHub, para saber se existe versão nova, e dá para desligar.{" "}
        <a href={PAGES.privacy}>Leia a página de privacidade</a>.
      </>
    ),
  },
  {
    q: "Vai ter versão para Mac ou Linux?",
    a: (
      <>
        Está nos planos, mas ainda sem data. Quando sair, a versão aparece na página de{" "}
        <a href={PAGES.versions}>versões</a>.
      </>
    ),
  },
];

export function FaqSection() {
  const head = useReveal<HTMLDivElement>();
  const list = useReveal<HTMLDivElement>();
  return (
    <section
      id="perguntas"
      aria-labelledby="perguntas-titulo"
      className="mx-auto flex max-w-[1200px] flex-col gap-8 px-5 pt-20 sm:gap-10 sm:px-8 sm:pt-24"
    >
      <div ref={head} className="flex max-w-[640px] flex-col gap-3">
        <span className="reveal-item text-[15px] font-semibold text-destaque-texto" style={stagger(0)}>
          Perguntas frequentes
        </span>
        <h2 id="perguntas-titulo" className="reveal-item titulo-secao" style={stagger(1)}>
          Antes de baixar.
        </h2>
      </div>
      <div ref={list} className="flex max-w-[860px] flex-col">
        {QUESTIONS.map(({ q, a }, i) => (
          <details key={q} className="reveal-item faq group border-b border-areia-forte" style={stagger(i)}>
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-[17px] leading-snug font-semibold transition-colors hover:text-destaque-texto sm:text-lg [&::-webkit-details-marker]:hidden">
              {q}
              <span
                aria-hidden="true"
                className="flex size-8 flex-none items-center justify-center rounded-full font-mono text-xl text-destaque-texto transition-[rotate,background-color] duration-300 group-open:rotate-45 group-open:bg-selo-rosa-fundo group-hover:bg-selo-rosa-fundo"
              >
                +
              </span>
            </summary>
            <p className="m-0 pb-6 text-argila-media">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
