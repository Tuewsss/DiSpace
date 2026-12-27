import type { MouseEvent } from "react";
import { ChevronDown } from "lucide-react";
import { Bullets, DocSection, Kbd, Note, Path, Steps, SubTitle, Ui } from "../components/Doc";
import { Layout, PageIntro } from "../components/Layout";
import { NEW_ISSUE_URL, PAGES } from "../lib/links";

const TOC: { id: string; label: string }[] = [
  { id: "requisitos", label: "Requisitos" },
  { id: "instalacao", label: "Instalação" },
  { id: "primeiro-escaneamento", label: "Primeiro escaneamento" },
  { id: "resultado", label: "Entendendo o resultado" },
  { id: "acoes", label: "Ações sobre um item" },
  { id: "tamanho-em-disco", label: "Tamanho em disco" },
  { id: "tema", label: "Tema claro e escuro" },
  { id: "idioma", label: "Idioma" },
  { id: "atualizacoes", label: "Atualizações" },
  { id: "atalhos", label: "Atalhos de teclado" },
  { id: "problemas", label: "Solução de problemas" },
  { id: "desinstalar", label: "Desinstalar" },
];

/** Same list as the app's shortcuts dialog (src/components/ShortcutsDialog.tsx). */
const SHORTCUTS: { title: string; items: { keys: string[]; action: string }[] }[] = [
  {
    title: "Em qualquer tela",
    items: [
      { keys: ["?", "F1"], action: "Mostrar a lista de atalhos" },
      { keys: ["Esc"], action: "Fechar janela ou menu" },
    ],
  },
  {
    title: "Início",
    items: [
      { keys: ["←", "→"], action: "Trocar de disco" },
      { keys: ["Enter"], action: "Escanear o disco escolhido" },
      { keys: ["Ctrl+O"], action: "Escolher uma pasta" },
    ],
  },
  {
    title: "Escaneando",
    items: [{ keys: ["Esc"], action: "Cancelar o escaneamento" }],
  },
  {
    title: "Resultado",
    items: [
      { keys: ["↑", "↓"], action: "Andar pela lista" },
      { keys: ["Home", "End"], action: "Primeiro e último item" },
      { keys: ["Enter"], action: "Abrir a pasta escolhida" },
      { keys: ["Backspace", "Alt+←", "Botão voltar do mouse"], action: "Voltar" },
      { keys: ["Alt+→", "Botão avançar do mouse"], action: "Avançar" },
      { keys: ["Alt+↑"], action: "Ir para a pasta de cima" },
      { keys: ["Esc"], action: "Tirar a seleção" },
      { keys: ["Ctrl+F"], action: "Buscar por nome em toda a análise" },
      { keys: ["Ctrl+C"], action: "Copiar o caminho do item" },
      { keys: ["Delete"], action: "Mover o item para a lixeira" },
      {
        keys: ["Ctrl+1", "Ctrl+2", "Ctrl+3", "Ctrl+4", "Ctrl+5"],
        action: "Abas Resumo, Pastas, Arquivos, Jogos e apps e Limpar",
      },
      { keys: ["F5"], action: "Escanear de novo" },
    ],
  },
];

const CATEGORIES: { color: string; name: string; examples: string }[] = [
  { color: "bg-cat-video", name: "Vídeos", examples: "filmes, gravações de tela, clipes" },
  { color: "bg-cat-app-data", name: "Apps e dados", examples: "pacotes de jogos, bancos de dados e caches de aplicativos" },
  { color: "bg-cat-system", name: "Sistema", examples: "programas (.exe, .dll), pagefile.sys, hiberfil.sys, imagens de disco virtual" },
  { color: "bg-cat-document", name: "Documentos", examples: "PDF, planilhas, apresentações, textos" },
  { color: "bg-cat-image", name: "Imagens", examples: "fotos, PNG, arquivos do Photoshop" },
  { color: "bg-cat-archive", name: "Compactados e instaladores", examples: "ZIP, RAR, 7z, ISO, .msi" },
  { color: "bg-cat-other", name: "Outros", examples: "o que não se encaixa acima, como músicas e código" },
];

function TocList({ onPick }: { onPick?: (e: MouseEvent<HTMLAnchorElement>) => void }) {
  return (
    <ol className="m-0 flex list-none flex-col gap-1 p-0 text-[15px]">
      {TOC.map(({ id, label }) => (
        <li key={id}>
          <a
            href={`#${id}`}
            onClick={onPick}
            className="inline-flex min-h-11 items-center text-argila-media no-underline hover:text-destaque-hover lg:min-h-0 lg:py-1"
          >
            {label}
          </a>
        </li>
      ))}
    </ol>
  );
}

export function DocsPage() {
  return (
    <Layout current="docs">
      <PageIntro eyebrow="Documentação" title="Como usar o DiSpace">
        Da instalação à limpeza do disco, passo a passo. Se algo não estiver aqui,{" "}
        <a href={NEW_ISSUE_URL}>abra um chamado no GitHub</a>.
      </PageIntro>

      <div className="mx-auto grid max-w-[1200px] gap-10 px-5 pb-24 sm:px-8 lg:grid-cols-[220px_1fr] lg:gap-12">
        {/* Phone and tablet: the table of contents folds, so the text starts right away. */}
        <details className="faq group rounded-[18px] border border-areia-borda bg-papel-claro lg:hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 font-semibold [&::-webkit-details-marker]:hidden">
            Nesta página
            <ChevronDown
              size={20}
              strokeWidth={2.25}
              aria-hidden="true"
              className="text-destaque-texto transition-[rotate] duration-300 group-open:rotate-180"
            />
          </summary>
          <nav aria-label="Nesta página" className="px-5 pb-4">
            <TocList onPick={(e) => e.currentTarget.closest("details")?.removeAttribute("open")} />
          </nav>
        </details>

        <nav aria-label="Nesta página" className="hidden lg:sticky lg:top-[100px] lg:block lg:self-start">
          <p className="m-0 mb-3 text-sm font-semibold text-argila">Nesta página</p>
          <TocList />
        </nav>

        <div className="flex max-w-[760px] min-w-0 flex-col gap-10 sm:gap-12">
          <DocSection id="requisitos" title="Requisitos">
            <Bullets>
              <li>Windows 10 ou Windows 11, 64 bits.</li>
              <li>
                Microsoft Edge WebView2, o componente que desenha a janela do app. Ele já vem no Windows 11 e na maioria
                das instalações do Windows 10. Se faltar, o instalador baixa sozinho (aí precisa de internet).
              </li>
              <li>Não precisa de permissão de administrador, nem para instalar nem para usar.</li>
            </Bullets>
            <p className="m-0">
              Versões para macOS e Linux estão nos planos, ainda sem data. Acompanhe na página de{" "}
              <a href={PAGES.versions}>versões</a>.
            </p>
          </DocSection>

          <DocSection id="instalacao" title="Instalação">
            <Steps>
              <li>
                Baixe o instalador na <a href={PAGES.download}>página inicial</a> ou na página de{" "}
                <a href={PAGES.versions}>versões</a>.
              </li>
              <li>Abra o arquivo baixado e siga as telas do instalador.</li>
              <li>
                Depois de instalado, o DiSpace aparece no <Ui>Menu Iniciar</Ui>.
              </li>
            </Steps>
            <Note title="Se o Windows mostrar “O Windows protegeu o computador”">
              <p className="m-0">
                Esse aviso é do SmartScreen. Ele aparece para programas que ainda não têm assinatura digital, que é
                paga e está nos planos do projeto. Para continuar:
              </p>
              <Steps>
                <li>
                  Clique em <Ui>Mais informações</Ui>.
                </li>
                <li>
                  Clique em <Ui>Executar assim mesmo</Ui>.
                </li>
              </Steps>
              <p className="m-0">
                Baixe sempre deste site ou da página de versões no GitHub. O código de cada versão é público.
              </p>
            </Note>
          </DocSection>

          <DocSection id="primeiro-escaneamento" title="Primeiro escaneamento">
            <Steps>
              <li>
                Na tela inicial, escolha um disco clicando no cartão dele (ou com as setas <Kbd>←</Kbd>{" "}
                <Kbd>→</Kbd>).
              </li>
              <li>
                Clique em <Ui>Escanear</Ui> (o botão mostra a letra do disco, por exemplo <Ui>Escanear C:</Ui>). Para
                analisar só uma pasta, use <Ui>Escolher pasta…</Ui>.
              </li>
              <li>Acompanhe o progresso. Dá para cancelar a qualquer momento.</li>
            </Steps>
            <SubTitle>As duas fases</SubTitle>
            <p className="m-0">
              <Ui>1. Lendo arquivos</Ui>: o DiSpace percorre as pastas e soma os tamanhos. Num disco inteiro, a
              porcentagem é calculada pelo espaço usado do disco, por isso é real. Numa pasta, o total não é conhecido
              de antemão: a barra fica em movimento e os contadores mostram quantos arquivos e pastas já foram lidos.
            </p>
            <p className="m-0">
              <Ui>2. Organizando resultados</Ui>: com tudo lido, ele ordena as pastas por tamanho. Essa fase tem
              contador próprio, para a barra nunca ficar parada sem explicação.
            </p>
            <Note title="Por que o primeiro escaneamento pode demorar mais?">
              <p className="m-0">
                Logo depois de ligar o computador, o Windows ainda não guardou as pastas na memória e tudo é lido do
                disco. Num segundo escaneamento, o mesmo disco costuma ser bem mais rápido.
              </p>
            </Note>
          </DocSection>

          <DocSection id="resultado" title="Entendendo o resultado">
            <SubTitle>O mapa de blocos</SubTitle>
            <p className="m-0">
              Cada bloco é uma pasta ou arquivo, e a área dele é proporcional ao espaço que ocupa. Dentro dos blocos
              grandes aparecem as subpastas. Passe o mouse para ver caminho, tamanho, porcentagem e número de arquivos.
              Clique num bloco para entrar na pasta.
            </p>
            <p className="m-0">A cor indica o tipo de arquivo que mais pesa ali:</p>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {CATEGORIES.map((c) => (
                <li key={c.name} className="flex items-baseline gap-3">
                  <span aria-hidden="true" className={`size-3 flex-none translate-y-0.5 rounded ${c.color}`} />
                  <span>
                    <Ui>{c.name}</Ui>: {c.examples}
                  </span>
                </li>
              ))}
            </ul>
            <p className="m-0">
              Itens muito pequenos são juntados em <Ui>outros (N itens)</Ui>. Clique nele, no mapa ou na lista, para
              ver o que tem dentro.
            </p>
            <SubTitle>A lista e o caminho</SubTitle>
            <p className="m-0">
              À direita fica a lista da pasta atual, da maior para a menor. Um clique seleciona; duplo clique ou{" "}
              <Kbd>Enter</Kbd> entram na pasta. Passe o mouse numa linha para ver os detalhes: tipo, número de
              arquivos, data de modificação e, nos itens reconhecidos, o nome da pasta no disco. No topo, o caminho é
              clicável e os botões voltar e avançar funcionam como no navegador.
            </p>
            <SubTitle>Busca por nome</SubTitle>
            <p className="m-0">
              A lupa no fim da linha do caminho (ou <Kbd>Ctrl+F</Kbd>) abre a busca. Digite parte do nome de um
              arquivo ou pasta: o painel da direita mostra o que foi encontrado em toda a análise, do maior para o
              menor, sem diferença entre maiúsculas e minúsculas. Duplo clique mostra o item no mapa e mantém os
              resultados na tela; o botão direito abre as ações de sempre. <Kbd>Esc</Kbd> ou clicar numa aba fecha
              a busca.
            </p>
            <SubTitle>As abas</SubTitle>
            <Bullets>
              <li>
                <Ui>Resumo</Ui>: abre sozinha ao fim de cada análise. Mostra a análise inteira dividida em jogos,
                apps, sistema, seus arquivos (a sua pasta de usuário, sem o AppData dos programas) e outros, com os
                maiores de cada grupo. Cada byte entra num grupo só: um jogo dentro da pasta da Steam conta como
                jogo, e o resto da Steam como app. No topo aparece quanto dá para liberar agora com os caches
                seguros, com um atalho para a aba Limpar. Clique num item para vê-lo na visão de pastas. Depois de
                abrir algo pelo Resumo, o botão voltar (ou <Kbd>Backspace</Kbd>) traz você de volta a ele.
              </li>
              <li>
                <Ui>Pastas</Ui>: a navegação normal, pasta por pasta.
              </li>
              <li>
                <Ui>Arquivos</Ui>: os arquivos da pasta atual, em qualquer nível, com três visões no topo:
                <Bullets>
                  <li>
                    <Ui>Maiores</Ui>: os arquivos mais pesados. O botão <Ui>Grandes e velhos</Ui> mostra só os seus
                    arquivos que têm 100 MB ou mais e não mudam há mais de um ano, que costumam ser instaladores,
                    backups e vídeos esquecidos. Arquivos de jogos e apps reconhecidos e das pastas de programas
                    (Windows, Program Files, ProgramData e AppData) ficam de fora, porque apagá-los quebraria o
                    programa. A lista de tipos ao lado filtra por vídeos, documentos, compactados e os outros tipos
                    do mapa.
                  </li>
                  <li>
                    <Ui>Por tipo</Ui>: quanto espaço cada extensão ocupa (.mp4, .zip, .iso…).
                  </li>
                  <li>
                    <Ui>Duplicados</Ui>: arquivos de 1 MB ou mais com exatamente o mesmo conteúdo, mesmo com nomes
                    diferentes. A busca só começa quando você clica em <Ui>Procurar</Ui>, porque o DiSpace precisa
                    ler os arquivos: primeiro compara o começo de cada um e só lê inteiros os que continuam iguais.
                    Numa pasta grande pode levar alguns minutos, e dá para cancelar. Arquivos de programas, jogos,
                    caches, do Windows e de projetos de programação (como node_modules) ficam de fora, e atalhos
                    para o mesmo arquivo (hardlinks) não contam como cópia. Em cada grupo, o primeiro é o mais
                    antigo; apague as cópias que sobram com o botão direito.
                  </li>
                </Bullets>
              </li>
              <li>
                <Ui>Jogos e apps</Ui>: tudo o que o DiSpace reconheceu na análise inteira, do maior para o menor, com
                filtros para jogos, apps, sistema e caches. Duplo clique mostra o item na visão de pastas; o botão
                direito abre as ações, como desinstalar.
              </li>
              <li>
                <Ui>Limpar</Ui>: os caches reconhecidos que os programas recriam sozinhos, com o total que dá para
                liberar. Os seguros já vêm marcados; os que pedem cuidado ficam numa seção à parte, desmarcados.{" "}
                <Ui>Limpar selecionados</Ui> move o conteúdo dessas pastas para a Lixeira e deixa as pastas no lugar,
                porque os programas precisam delas. O que estiver em uso fica.
              </li>
            </Bullets>
            <SubTitle>O que cresceu desde a última limpeza</SubTitle>
            <p className="m-0">
              Depois de cada limpeza (pela aba Limpar ou mandando algo para a lixeira pelo DiSpace), o app guarda o
              tamanho das pastas principais, até 5 níveis abaixo do que foi escaneado. Nas próximas análises do mesmo
              disco ou pasta, o Resumo mostra quanto cresceu desde a última limpeza e quais pastas mais cresceram ou
              diminuíram, como a pasta Temp que engordou de novo ou um jogo instalado. Enquanto você não limpar nada,
              a comparação é com a primeira análise. Só aparecem mudanças acima de 64 MB, e a pasta mais específica que
              explica a mudança. Clique numa pasta para abri-la.
            </p>
            <p className="m-0">
              Esse histórico fica só no seu computador, com menos de 1 MB por disco. Para desligar, abra a engrenagem
              de <Ui>Configurações</Ui> e, em <Ui>Histórico</Ui>, desmarque <Ui>Comparar com a última limpeza</Ui>;{" "}
              <Ui>Apagar histórico</Ui> apaga o que já foi guardado.
            </p>
            <SubTitle>Jogos, apps e partes do Windows</SubTitle>
            <p className="m-0">
              O DiSpace reconhece os jogos da Steam, Epic Games, GOG, Ubisoft, EA, Riot, Battle.net e do app Xbox,
              os launchers dessas lojas, o Roblox, os programas instalados no Windows, partes do sistema (como o
              arquivo de paginação e a pasta WinSxS) e caches conhecidos (navegadores, shaders da placa de vídeo,
              Windows Update). No mapa e na lista, eles aparecem com o nome real e um selo com a loja, como{" "}
              <Ui>Counter-Strike 2 · Steam</Ui> ou <Ui>Fortnite · Epic</Ui>; quando a pasta no disco tem outro
              nome, ele aparece logo abaixo. Na lista, cada item mostra o ícone do próprio programa ou jogo, tirado
              do arquivo instalado; partes do Windows e caches sem programa ganham um desenho simples. Tudo é lido
              no próprio computador, sem internet.
            </p>
            <p className="m-0">
              Alguns caches de launchers também são reconhecidos: as atualizações já baixadas do Ubisoft Connect e
              as versões antigas do Roblox, que sobram depois de cada atualização e podem ocupar alguns gigabytes.
            </p>
            <SubTitle>Pastas sem acesso e atalhos de pasta</SubTitle>
            <p className="m-0">
              Algumas pastas do sistema não podem ser lidas sem permissão de administrador. Elas aparecem com um
              cadeado e o total fica no rodapé, como <Ui>21 pastas sem acesso</Ui>. Atalhos de pasta do Windows
              (junctions e links simbólicos) aparecem com um ícone de link e não são seguidos: assim nada é contado
              duas vezes e a navegação nunca entra em loop.
            </p>
            <p className="m-0">
              Um mesmo arquivo também pode ter mais de um nome, em pastas diferentes (hardlink). O espaço conta só no
              primeiro nome encontrado; os outros aparecem com a etiqueta <Ui>Hardlink</Ui> e 0 B. O{" "}
              <Ui>Resumo</Ui> mostra no fim quanto espaço deixou de ser contado duas vezes.
            </p>
          </DocSection>

          <DocSection id="acoes" title="Ações sobre um item">
            <p className="m-0">Clique com o botão direito num bloco ou numa linha da lista:</p>
            <Bullets>
              <li>
                <Ui>Abrir no Explorer</Ui>: mostra o item no Explorador de Arquivos.
              </li>
              <li>
                <Ui>Copiar caminho</Ui>: copia o caminho completo, como <Path>C:\Users\Você\Vídeos</Path>.
              </li>
              <li>
                <Ui>Re-escanear esta pasta</Ui>: atualiza só essa pasta, sem varrer o disco inteiro de novo. Útil
                depois de apagar algo por fora do DiSpace.
              </li>
              <li>
                <Ui>Desinstalar…</Ui>: aparece em jogos e programas reconhecidos. Abre o desinstalador do próprio
                programa, ou a Steam no caso de jogos da Steam, e mostra quanto já foi removido. No fim, o mapa se
                atualiza sozinho; se sobrarem arquivos, dá para mover os restos para a lixeira.
              </li>
              <li>
                <Ui>Mover para a lixeira…</Ui>: abre uma confirmação com o nome, o caminho e o tamanho.
              </li>
            </Bullets>
            <SubTitle>Pode apagar?</SubTitle>
            <p className="m-0">
              Antes de mover, o DiSpace diz o que sabe sobre o item. Partes do Windows, como System32, WinSxS e o
              arquivo de paginação, são protegidas e não vão para a lixeira, nem uma pasta que contenha uma delas.
              Jogos e programas pedem uma confirmação a mais e sugerem desinstalar, para não deixar restos. Caches
              reconhecidos, como os temporários e o cache do navegador, são esvaziados: o conteúdo vai para a
              Lixeira e a pasta continua.
            </p>
            <Note title="O DiSpace nunca apaga de vez">
              <p className="m-0">
                Tudo vai para a Lixeira do Windows, de onde dá para restaurar. Se um item não couber na Lixeira ou
                estiver numa unidade de rede, a operação é cancelada e nada é apagado. O espaço só volta de verdade
                quando você esvazia a Lixeira.
              </p>
            </Note>
          </DocSection>

          <DocSection id="tamanho-em-disco" title="Tamanho em disco">
            <p className="m-0">
              Por padrão, o DiSpace mostra o tamanho dos arquivos. O espaço que eles ocupam de verdade no disco pode
              ser diferente: arquivos compactados pelo Windows ocupam menos, e arquivos do OneDrive que estão só na
              nuvem quase não ocupam nada.
            </p>
            <p className="m-0">
              Para ver os dois, abra a engrenagem de <Ui>Configurações</Ui>, no topo da tela, e em{" "}
              <Ui>Escaneamento</Ui> ligue <Ui>Medir tamanho em disco</Ui>. Vale a partir do próximo escaneamento, que fica um pouco mais lento.
            </p>
          </DocSection>

          <DocSection id="tema" title="Tema claro e escuro">
            <p className="m-0">
              O DiSpace tem um tema claro e um escuro, nos mesmos tons de terra. Na engrenagem de{" "}
              <Ui>Configurações</Ui>, em <Ui>Aparência</Ui> › <Ui>Tema</Ui>, escolha <Ui>Sistema</Ui>, <Ui>Claro</Ui> ou <Ui>Escuro</Ui>.
            </p>
            <p className="m-0">
              Com <Ui>Sistema</Ui>, que é o padrão, o app acompanha o modo claro ou escuro do Windows, inclusive se
              ele mudar com o app aberto. A escolha fica guardada para as próximas vezes.
            </p>
          </DocSection>

          <DocSection id="idioma" title="Idioma">
            <p className="m-0">
              O DiSpace fala português, inglês e espanhol. Para trocar, abra a engrenagem de <Ui>Configurações</Ui> e
              escolha em <Ui>Idioma</Ui>. O app muda na hora, sem reiniciar, e a escolha fica guardada para as próximas
              vezes.
            </p>
            <p className="m-0">
              Na primeira vez, o app segue o idioma escolhido no instalador. Além dos três idiomas, há duas opções
              automáticas: <Ui>Idioma da instalação</Ui>, que mantém o do instalador, e <Ui>Sistema</Ui>, que
              acompanha o idioma do Windows.
            </p>
            <p className="m-0">
              O instalador tem mais idiomas que o app. Se o escolhido ainda não estiver disponível, as Configurações
              avisam e o app usa o idioma do Windows ou, se também não tiver esse, o inglês.
            </p>
          </DocSection>

          <DocSection id="atualizacoes" title="Atualizações">
            <p className="m-0">
              Ao abrir, o DiSpace procura no GitHub se existe versão nova. Se existir, aparece um aviso no topo com{" "}
              <Ui>Atualizar agora</Ui> e <Ui>Depois</Ui>. Nada é instalado sem você pedir.
            </p>
            <Steps>
              <li>
                Clique em <Ui>Atualizar agora</Ui>. O app baixa a versão nova e mostra o progresso.
              </li>
              <li>
                O DiSpace fecha e a instalação roda sem mostrar nenhuma janela. Em alguns segundos o app abre de
                novo, já atualizado. Se estiver no meio de um resultado, ele se perde: é só escanear de novo.
              </li>
            </Steps>
            <p className="m-0">
              Na engrenagem de <Ui>Configurações</Ui>, em <Ui>Atualizações</Ui>, dá para procurar na hora, em <Ui>Procurar atualizações</Ui>, ou
              desligar a busca automática, em <Ui>Procurar atualizações ao abrir</Ui>. A busca não envia nada sobre
              os seus arquivos; veja a página de <a href={PAGES.privacy}>privacidade</a>.
            </p>
            <Note title="Tem a versão 0.1.0?">
              <p className="m-0">
                Ela ainda não sabia se atualizar. Baixe a versão nova uma vez pela{" "}
                <a href={PAGES.download}>página inicial</a> e instale por cima, sem desinstalar. Daí em diante, as
                atualizações aparecem no próprio app.
              </p>
            </Note>
          </DocSection>

          <DocSection id="atalhos" title="Atalhos de teclado">
            <p className="m-0">
              No app, aperte <Kbd>?</Kbd> ou <Kbd>F1</Kbd> para ver esta lista a qualquer momento.
            </p>
            {SHORTCUTS.map((group) => (
              <div key={group.title} className="flex flex-col gap-2">
                <SubTitle>{group.title}</SubTitle>
                <table className="w-full border-collapse text-[15px]">
                  <thead className="sr-only">
                    <tr>
                      <th scope="col">Ação</th>
                      <th scope="col">Teclas</th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.items.map((item) => (
                      <tr key={item.action} className="border-b border-areia-borda last:border-b-0">
                        <td className="py-2 pr-4 align-top">{item.action}</td>
                        <td className="py-2 text-right">
                          <span className="inline-flex flex-wrap justify-end gap-1.5">
                            {item.keys.map((key) => (
                              <Kbd key={key}>{key}</Kbd>
                            ))}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </DocSection>

          <DocSection id="problemas" title="Solução de problemas">
            <SubTitle>“Não deu para mover para a lixeira” em Documentos, Imagens ou Área de Trabalho</SubTitle>
            <p className="m-0">
              Isso acontece quando o <Ui>Acesso controlado a pastas</Ui> do Windows (proteção contra ransomware) está
              ligado: ele bloqueia programas que não conhece. Rodar como administrador não resolve. O DiSpace mostra
              um botão que abre a configuração certa. Para liberar:
            </p>
            <Steps>
              <li>
                Abra <Ui>Segurança do Windows</Ui> › <Ui>Proteção contra vírus e ameaças</Ui>.
              </li>
              <li>
                Em <Ui>Proteção contra ransomware</Ui>, clique em <Ui>Gerenciar proteção contra ransomware</Ui>.
              </li>
              <li>
                Clique em <Ui>Permitir um aplicativo pelo Acesso controlado a pastas</Ui>, depois em{" "}
                <Ui>Adicionar um aplicativo permitido</Ui>, e escolha o DiSpace.
              </li>
            </Steps>

            <SubTitle>“O arquivo está aberto em outro programa”</SubTitle>
            <p className="m-0">Feche o programa que está usando o arquivo e tente de novo.</p>

            <SubTitle>Muitas pastas sem acesso</SubTitle>
            <p className="m-0">
              É normal em pastas de sistema, como <Path>C:\System Volume Information</Path>. O que não pode ser lido
              fica de fora da soma, por isso o total pode ser um pouco menor que o espaço usado que o Windows mostra.
            </p>

            <SubTitle>O tamanho é diferente do que o Explorer mostra</SubTitle>
            <p className="m-0">
              Veja <a href="#tamanho-em-disco">Tamanho em disco</a>. Além disso, arquivos com mais de um nome (hard
              links) contam uma vez só no DiSpace, enquanto o Explorer soma de novo em cada nome. O Windows usa
              muito isso na pasta <Path>C:\Windows\WinSxS</Path>, por isso a pasta Windows costuma parecer maior no
              Explorer.
            </p>

            <SubTitle>Encontrou um erro?</SubTitle>
            <p className="m-0">
              <a href={NEW_ISSUE_URL}>Abra um chamado no GitHub</a> contando o que fez, o que esperava e o que
              aconteceu. Se puder, mande um print e a versão do Windows.
            </p>
          </DocSection>

          <DocSection id="desinstalar" title="Desinstalar">
            <Steps>
              <li>
                Abra <Ui>Configurações</Ui> › <Ui>Aplicativos</Ui> › <Ui>Aplicativos instalados</Ui>.
              </li>
              <li>
                Procure <Ui>DiSpace</Ui>, clique em <Ui>⋯</Ui> e depois em <Ui>Desinstalar</Ui>.
              </li>
            </Steps>
            <p className="m-0">
              O DiSpace guarda três coisas em <Path>%LOCALAPPDATA%\com.dispace.app</Path>: o histórico usado para
              mostrar o que cresceu, as suas preferências e os arquivos do WebView2, o componente que desenha a janela.
              Para não deixar nada para trás, marque a opção de apagar os dados do app no desinstalador.
            </p>
          </DocSection>
        </div>
      </div>
    </Layout>
  );
}
