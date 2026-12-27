import { Bullets, DocSection, Path } from "../components/Doc";
import { Layout, PageIntro } from "../components/Layout";
import { LANG } from "../lib/i18n";
import { NEW_ISSUE_URL, REPO_URL } from "../lib/links";

export function PrivacyPage() {
  return LANG === "en" ? <PrivacyEn /> : <PrivacyPt />;
}

function PrivacyPt() {
  return (
    <Layout current="privacy">
      <PageIntro eyebrow="Privacidade" title="Seus arquivos ficam no seu computador">
        Resumo: o DiSpace não tem conta, não tem telemetria e não envia nada sobre os seus arquivos para lugar nenhum.
      </PageIntro>

      <div className="mx-auto flex max-w-[760px] flex-col gap-12 px-5 pb-24 sm:px-8">
        <DocSection id="app" title="O aplicativo">
          <Bullets>
            <li>O escaneamento acontece inteiro no seu computador e funciona sem internet.</li>
            <li>
              Para reconhecer jogos e programas, o app lê informações que já estão no seu computador: a lista de
              programas instalados do Windows e os arquivos de configuração das lojas de jogos (Steam, Epic Games,
              Ubisoft, GOG, Xbox e Roblox). Ele só lê, nada muda, e nada disso sai do computador.
            </li>
            <li>
              Só quando você pede para procurar duplicados o app lê o conteúdo dos arquivos, para comparar uns com os
              outros. A comparação acontece no seu computador, nada é guardado e nada sai dele.
            </li>
            <li>
              A única conexão que o app faz é procurar versão nova: ao abrir, ele baixa do GitHub um arquivo pequeno
              que diz qual é a versão mais recente. Nada sobre você ou os seus arquivos vai junto. Nessa consulta, o
              GitHub recebe o seu endereço IP, como em qualquer visita a um site dele. Dá para desligar em{" "}
              <strong>Configurações</strong> › <strong>Atualizações</strong> ›{" "}
              <strong>Procurar atualizações ao abrir</strong>. A versão nova só é
              baixada e instalada quando você clicar em <strong>Atualizar agora</strong>.
            </li>
            <li>
              O app não coleta nem envia dados: nada de estatísticas de uso, relatórios de erro automáticos, anúncios
              ou conta.
            </li>
            <li>
              Os resultados ficam na memória enquanto o app está aberto e somem ao fechar. Para mostrar o que cresceu
              desde a última limpeza, o app guarda no seu computador, na primeira análise e depois de cada limpeza, um
              retrato pequeno: o nome e o tamanho das pastas principais (só pastas, nunca o conteúdo dos arquivos).
              Esse retrato nunca sai do computador. Dá para desligar em <strong>Configurações</strong> ›{" "}
              <strong>Histórico</strong> › <strong>Comparar com a última limpeza</strong> e apagar o que já foi guardado em{" "}
              <strong>Apagar histórico</strong>. Fora isso, o app só guarda as suas escolhas nas
              Configurações e os arquivos do WebView2, o componente da Microsoft que desenha a janela. Tudo fica em{" "}
              <Path>%LOCALAPPDATA%\com.dispace.app</Path>.
            </li>
            <li>
              O app só mexe nos seus arquivos quando você pede, e só para mover para a Lixeira do Windows, depois de
              confirmar.
            </li>
          </Bullets>
          <p className="m-0">
            Você não precisa confiar só nesta página: o <a href={REPO_URL}>código-fonte</a> é aberto.
          </p>
        </DocSection>

        <DocSection id="site" title="Este site">
          <Bullets>
            <li>Não usa cookies, rastreadores nem ferramentas de análise de visitas.</li>
            <li>
              Para mostrar a versão mais recente e as notas de cada versão, o seu navegador consulta a API pública do
              GitHub. Nessa consulta, o GitHub recebe o seu endereço IP, como em qualquer visita a um site dele.
            </li>
            <li>
              O site fica hospedado na Cloudflare, que, como todo serviço de hospedagem, registra dados técnicos das
              visitas (como endereço IP) para funcionar e se proteger de ataques.
            </li>
            <li>Os downloads são servidos pelo GitHub.</li>
            <li>
              Quando você clica em Baixar, o site soma 1 num contador da sua região (por exemplo, Brasil ou Europa). A
              região vem do endereço IP na hora do clique. O contador não guarda o IP, a cidade nem nada que identifique
              você.
            </li>
          </Bullets>
        </DocSection>

        <DocSection id="contato" title="Dúvidas">
          <p className="m-0">
            Se tiver alguma pergunta sobre privacidade, <a href={NEW_ISSUE_URL}>abra um chamado no GitHub</a>.
          </p>
          <p className="m-0 text-sm text-argila-suave">Última atualização: dezembro de 2026.</p>
        </DocSection>
      </div>
    </Layout>
  );
}

/** Os nomes dos menus são os do app em inglês (src/i18n/en.ts). */
function PrivacyEn() {
  return (
    <Layout current="privacy">
      <PageIntro eyebrow="Privacy" title="Your files stay on your computer">
        In short: DiSpace has no account, no telemetry, and sends nothing about your files anywhere.
      </PageIntro>

      <div className="mx-auto flex max-w-[760px] flex-col gap-12 px-5 pb-24 sm:px-8">
        <DocSection id="app" title="The app">
          <Bullets>
            <li>The scan happens entirely on your computer and works offline.</li>
            <li>
              To recognize games and programs, the app reads information that is already on your computer: the
              Windows list of installed programs and the settings files of game stores (Steam, Epic Games, Ubisoft,
              GOG, Xbox and Roblox). It only reads them, nothing is changed, and none of it leaves your computer.
            </li>
            <li>
              Only when you ask it to look for duplicates does the app read the contents of files, to compare them with
              each other. The comparison happens on your computer, nothing is stored and nothing leaves it.
            </li>
            <li>
              The only connection the app makes is to check for a new version: when it opens, it downloads a small
              file from GitHub that says which version is the latest. Nothing about you or your files goes with it. In
              that request, GitHub receives your IP address, as with any visit to one of its sites. You can turn it off
              in <strong>Settings</strong> › <strong>Updates</strong> › <strong>Check for updates on start</strong>. The new version is only
              downloaded and installed when you click <strong>Update now</strong>.
            </li>
            <li>
              The app does not collect or send data: no usage statistics, no automatic error reports, no ads and no
              account.
            </li>
            <li>
              Results stay in memory while the app is open and are gone when you close it. To show what has grown since
              your last cleanup, the app keeps a small snapshot on your computer, on the first scan and after each
              cleanup: the name and size of the main folders (folders only, never the contents of files). This snapshot
              never leaves your computer. You can turn it off in <strong>Settings</strong> › <strong>History</strong> ›{" "}
              <strong>Compare with the last cleanup</strong> and erase what was already saved with{" "}
              <strong>Clear history</strong>. Apart from that, the app only stores your choices in
              Settings and the files of WebView2, the Microsoft component that draws the window. Everything is kept in{" "}
              <Path>%LOCALAPPDATA%\com.dispace.app</Path>.
            </li>
            <li>
              The app only touches your files when you ask it to, and only to move them to the Windows Recycle Bin,
              after you confirm.
            </li>
          </Bullets>
          <p className="m-0">
            You do not have to rely on this page alone: the <a href={REPO_URL}>source code</a> is open.
          </p>
        </DocSection>

        <DocSection id="site" title="This website">
          <Bullets>
            <li>It does not use cookies, trackers or visitor analytics tools.</li>
            <li>
              To show the latest version and the notes of each release, your browser queries the public GitHub API. In
              that request, GitHub receives your IP address, as with any visit to one of its sites.
            </li>
            <li>
              The site is hosted on Cloudflare, which, like any hosting service, logs technical data about visits (such
              as IP addresses) to run and to protect itself from attacks.
            </li>
            <li>Downloads are served by GitHub.</li>
            <li>
              When you click Download, the site adds 1 to a counter for your region (for example, Brazil or Europe). The
              region comes from your IP address at the moment of the click. The counter does not store your IP address,
              your city or anything that identifies you.
            </li>
          </Bullets>
        </DocSection>

        <DocSection id="contato" title="Questions">
          <p className="m-0">
            If you have any question about privacy, <a href={NEW_ISSUE_URL}>open an issue on GitHub</a>.
          </p>
          <p className="m-0 text-sm text-argila-suave">Last updated: December 2026.</p>
        </DocSection>
      </div>
    </Layout>
  );
}
