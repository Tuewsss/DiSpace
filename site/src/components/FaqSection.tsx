import type { ReactNode } from "react";
import { PAGES } from "../lib/links";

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
  return (
    <section
      id="perguntas"
      aria-labelledby="perguntas-titulo"
      className="mx-auto flex max-w-[1200px] flex-col gap-10 px-5 pt-24 sm:px-8"
    >
      <div className="flex max-w-[640px] flex-col gap-3">
        <span className="text-[15px] font-semibold text-destaque-texto">Perguntas frequentes</span>
        <h2 id="perguntas-titulo" className="titulo-secao">
          Antes de baixar.
        </h2>
      </div>
      <div className="flex max-w-[860px] flex-col">
        {QUESTIONS.map(({ q, a }) => (
          <details key={q} className="group border-b border-areia-forte">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-lg font-semibold [&::-webkit-details-marker]:hidden">
              {q}
              <span aria-hidden="true" className="font-mono text-xl text-destaque-texto group-open:rotate-45">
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
