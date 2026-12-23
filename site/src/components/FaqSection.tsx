import type { ReactNode } from "react";
import { tr } from "../lib/i18n";
import { PAGES } from "../lib/links";
import { stagger, useReveal } from "../lib/reveal";

const QUESTIONS_PT: { q: string; a: ReactNode }[] = [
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
    q: "Como sei se é seguro apagar?",
    a: (
      <>
        O DiSpace marca o que reconhece como “Pode limpar”, “Cuidado” ou “Não mexer” e explica o motivo antes de você
        confirmar. As partes do Windows marcadas como “Não mexer” ele nem deixa mover. O que ele não reconhece, como
        seus documentos, fica por sua conta.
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

const QUESTIONS_EN: { q: string; a: ReactNode }[] = [
  {
    q: "Is DiSpace free?",
    a: <>Yes. It is free, ad-free and open source, under the MIT License. You can read all of its code on GitHub.</>,
  },
  {
    q: "Is the app available in English?",
    a: (
      <>
        Yes, and in Portuguese and Spanish too. It opens in the language you pick in the installer, and you can change
        it in Settings.
      </>
    ),
  },
  {
    q: "Can it delete my files on its own?",
    a: (
      <>
        No. DiSpace only touches a file when you ask it to, and even then it only moves it to the Windows Recycle Bin,
        after a confirmation that shows the path and the size. It never deletes anything permanently: you can restore
        it from the Recycle Bin.
      </>
    ),
  },
  {
    q: "How do I know if something is safe to delete?",
    a: (
      <>
        DiSpace marks what it recognizes as “Safe to clean”, “Careful” or “Don't touch” and explains why before you
        confirm. It won't even let you move the parts of Windows marked “Don't touch”. What it doesn't recognize, like
        your documents, is up to you.
      </>
    ),
  },
  {
    q: "Do I need to run it as administrator?",
    a: (
      <>
        No. Without administrator rights, some protected system folders cannot be read. They are shown as having no
        access and are counted at the bottom of the result, so you know what was left out.
      </>
    ),
  },
  {
    q: "Why does Windows show a warning when installing?",
    a: (
      <>
        The installer does not have a digital signature yet, which costs money. Without one, SmartScreen warns about
        any new program. Click “More info” and then “Run anyway”.{" "}
        <a href={`${PAGES.docs}#instalacao`}>See the step-by-step guide</a> (in Portuguese).
      </>
    ),
  },
  {
    q: "Does DiSpace send my data anywhere?",
    a: (
      <>
        No. The scan happens entirely on your computer and works offline. There is no account, no ads and no
        telemetry. The only connection is to GitHub, to check for a new version, and you can turn it off.{" "}
        <a href={PAGES.privacy}>Read the privacy page</a>.
      </>
    ),
  },
  {
    q: "Will there be a Mac or Linux version?",
    a: (
      <>
        It is planned, but there is no date yet. When it comes out, it will show up on the{" "}
        <a href={PAGES.versions}>releases page</a>.
      </>
    ),
  },
];

const QUESTIONS = tr(QUESTIONS_PT, QUESTIONS_EN);

export function FaqSection() {
  const head = useReveal<HTMLDivElement>();
  const list = useReveal<HTMLDivElement>();
  return (
    <section
      id="perguntas"
      aria-labelledby="perguntas-titulo"
      className="mx-auto flex max-w-[1200px] flex-col gap-5 px-5 pt-14 sm:gap-10 sm:px-8 sm:pt-24"
    >
      <div ref={head} className="flex max-w-[640px] flex-col gap-3">
        <span className="reveal-item text-[15px] font-semibold text-destaque-texto" style={stagger(0)}>
          {tr("Perguntas frequentes", "FAQ")}
        </span>
        <h2 id="perguntas-titulo" className="reveal-item titulo-secao" style={stagger(1)}>
          {tr("Antes de baixar.", "Before you download.")}
        </h2>
      </div>
      <div ref={list} className="flex max-w-[860px] flex-col">
        {QUESTIONS.map(({ q, a }, i) => (
          <details key={q} className="reveal-item faq group border-b border-areia-forte" style={stagger(i)}>
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-base leading-snug sm:py-5 font-semibold transition-colors hover:text-destaque-texto sm:text-lg [&::-webkit-details-marker]:hidden">
              {q}
              <span
                aria-hidden="true"
                className="flex size-8 flex-none items-center justify-center rounded-full font-mono text-xl text-destaque-texto transition-[rotate,background-color] duration-300 group-open:rotate-45 group-open:bg-selo-rosa-fundo group-hover:bg-selo-rosa-fundo"
              >
                +
              </span>
            </summary>
            <p className="m-0 pb-5 text-[15px] text-argila-media sm:pb-6 sm:text-[17px]">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
