import { Bullets, DocSection } from "../components/Doc";
import { Layout, PageIntro } from "../components/Layout";
import { NEW_ISSUE_URL, REPO_URL } from "../lib/links";

export function PrivacyPage() {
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
              <strong>Apagar histórico</strong>. Fora isso, o app só guarda as suas escolhas nas Configurações.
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
