import { Layout, PageIntro } from "../components/Layout";
import { PAGES } from "../lib/links";

export function NotFoundPage() {
  return (
    <Layout current="notFound">
      <PageIntro eyebrow="Erro 404" title="Essa página não existe.">
        O endereço pode ter mudado ou ter sido digitado errado.
      </PageIntro>
      <div className="mx-auto flex max-w-[1200px] flex-col gap-3 px-5 pb-24 sm:flex-row sm:flex-wrap sm:gap-3.5 sm:px-8">
        <a href={PAGES.home} className="btn btn-primario px-6 py-3">
          Ir para o início
        </a>
        <a href={PAGES.docs} className="btn btn-secundario px-6 py-3">
          Ver a documentação
        </a>
      </div>
    </Layout>
  );
}
