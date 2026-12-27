import { useState, type ReactNode } from "react";
import { ChevronDown, Download } from "lucide-react";
import { Layout, PageIntro } from "../components/Layout";
import { ReleaseNotes } from "../components/ReleaseNotes";
import { countDownload } from "../lib/downloads";
import { GITHUB_RELEASES_URL, PAGES, REPO_URL } from "../lib/links";
import { useReveal } from "../lib/reveal";
import { formatDate, formatSize, useReleases, type Release } from "../lib/release";

/**
 * One version. The newest comes open; older ones show only the name, the download and the GitHub
 * link, and "Ampliar" opens their notes, so the page stays short.
 */
function ReleaseCard({ release, latest, first }: { release: Release; latest: boolean; first: boolean }) {
  const date = formatDate(release.publishedAt);
  const ref = useReveal<HTMLElement>();
  const [open, setOpen] = useState(first);
  const notesId = `notas-${release.version}`;
  return (
    <article
      ref={ref}
      aria-labelledby={`v-${release.version}`}
      className="reveal-item flex min-w-0 flex-col gap-5 rounded-[20px] border border-areia-borda bg-papel-claro p-5 sm:p-7"
    >
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 id={`v-${release.version}`} className="m-0 text-2xl font-bold tracking-[-0.02em]">
          {release.name === release.version ? `Versão ${release.version}` : release.name}
        </h2>
        {latest && (
          <span className="rounded-full bg-selo-fundo px-3 py-1 text-sm font-semibold text-selo-texto">Mais recente</span>
        )}
        {release.prerelease && (
          <span className="rounded-full bg-ocre-fundo px-3 py-1 text-sm font-semibold text-ocre-texto">Versão de teste</span>
        )}
        {date && (
          <time dateTime={release.publishedAt} className="text-sm text-argila-suave">
            {date}
          </time>
        )}
        {!first && (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={notesId}
            onClick={() => setOpen((v) => !v)}
            className="btn btn-secundario ml-auto px-4 py-2 text-[15px]"
          >
            {open ? "Recolher" : "Ampliar"}
            <ChevronDown
              size={18}
              strokeWidth={2}
              aria-hidden="true"
              className={`transition-transform duration-200 ${open ? "rotate-180" : ""}`}
            />
          </button>
        )}
      </header>

      {open && (
        <div id={notesId}>
          {release.notes ? (
            <ReleaseNotes markdown={release.notes} />
          ) : (
            <p className="m-0 text-argila-suave">Esta versão não tem notas.</p>
          )}
        </div>
      )}

      <div
        className={`flex flex-col gap-x-5 gap-y-3 sm:flex-row sm:flex-wrap sm:items-center ${
          open ? "border-t border-areia-borda pt-5" : ""
        }`}
      >
        {release.installer && (
          <a href={release.installer.url} onClick={countDownload} className="btn btn-primario px-5 py-2.5">
            <Download size={18} strokeWidth={2} aria-hidden="true" />
            Baixar para Windows
            <span className="font-mono text-sm font-medium">{formatSize(release.installer.size)}</span>
          </a>
        )}
        <a href={release.pageUrl} className="text-[15px]">
          Todos os arquivos desta versão no GitHub
        </a>
      </div>
    </article>
  );
}

function Message({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-[20px] border border-areia-borda bg-papel-claro p-5 text-argila-media sm:p-7">{children}</div>
  );
}

export function VersionsPage() {
  const releases = useReleases();

  return (
    <Layout current="versions">
      <PageIntro eyebrow="Versões" title="O que mudou em cada versão">
        Todas as versões publicadas do DiSpace, da mais nova para a mais antiga. As mesmas informações estão na{" "}
        <a href={GITHUB_RELEASES_URL}>página de versões do GitHub</a>.
      </PageIntro>

      <div className="mx-auto flex max-w-[860px] flex-col gap-6 px-5 pb-24 sm:px-8" aria-live="polite">
        {releases.status === "loading" && <Message>Carregando as versões…</Message>}

        {releases.status === "error" && (
          <Message>
            Não deu para carregar as versões agora. Veja direto na{" "}
            <a href={GITHUB_RELEASES_URL}>página de versões do GitHub</a>.
          </Message>
        )}

        {releases.status === "ready" && releases.data.length === 0 && (
          <Message>
            <p className="m-0 mb-2 font-semibold text-argila">Nenhuma versão publicada ainda.</p>
            <p className="m-0">
              A primeira versão está sendo preparada. Enquanto isso, dá para acompanhar o desenvolvimento no{" "}
              <a href={REPO_URL}>GitHub</a> ou ler a <a href={PAGES.docs}>documentação</a>.
            </p>
          </Message>
        )}

        {releases.status === "ready" &&
          releases.data.map((release, i) => (
            <ReleaseCard
              key={release.version}
              release={release}
              latest={i === 0 && !release.prerelease}
              first={i === 0}
            />
          ))}
      </div>
    </Layout>
  );
}
