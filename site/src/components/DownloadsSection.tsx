import { useDownloads, type Downloads } from "../lib/downloads";
import { LOCALE, tr } from "../lib/i18n";
import { stagger, useReveal } from "../lib/reveal";
import { SectionTitle } from "./Sections";

/** Com menos downloads que isto, a seção não aparece. */
const MIN_TO_SHOW = 50;

/** "2027-01" vira "janeiro de 2027" ou "January 2027". */
function formatMonth(month: string): string {
  const [year, number] = month.split("-").map(Number);
  return new Date(year, number - 1).toLocaleDateString(LOCALE, { month: "long", year: "numeric" });
}

export function DownloadsSection() {
  const downloads = useDownloads();
  if (downloads === null || downloads.total < MIN_TO_SHOW) return null;
  return <DownloadsChart downloads={downloads} />;
}

/** Separado para só montar com os dados prontos: a entrada ao rolar precisa da seção já na página. */
function DownloadsChart({ downloads }: { downloads: Downloads }) {
  const chart = useReveal<HTMLDivElement>();
  const largest = Math.max(...downloads.regions.map((r) => r.total));
  const month = formatMonth(downloads.since);
  return (
    <section aria-labelledby="downloads-titulo" className="bg-areia py-14 sm:py-24">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-7 px-5 sm:gap-11 sm:px-8">
        <SectionTitle id="downloads-titulo" title={tr("Onde o DiSpace já chegou.", "Where DiSpace has landed.")} />
        <div ref={chart} className="flex flex-col gap-7 sm:gap-10 lg:flex-row lg:items-start lg:gap-16">
          <p className="reveal-item m-0 flex flex-col gap-1 lg:w-[260px] lg:flex-none" style={stagger(0)}>
            <strong className="font-display text-5xl leading-none font-extrabold tracking-[-0.02em] sm:text-6xl">
              {downloads.total.toLocaleString(LOCALE)}
            </strong>
            <span className="text-[15px] text-argila-media sm:text-[17px]">
              {tr(`downloads pelo site desde ${month}`, `downloads from this site since ${month}`)}
            </span>
          </p>
          <ul className="m-0 flex min-w-0 flex-1 list-none flex-col gap-4 p-0 sm:gap-5">
            {downloads.regions.map(({ id, name, total }, i) => (
              <li key={id} className="reveal-item flex flex-col gap-1.5" style={stagger(i + 1)}>
                <div className="flex items-baseline justify-between gap-4">
                  <span className="text-[15px] font-semibold sm:text-[17px]">{name}</span>
                  <span className="font-mono text-[15px]">{total.toLocaleString(LOCALE)}</span>
                </div>
                <div aria-hidden="true" className="h-3 overflow-hidden rounded-full bg-areia-forte">
                  <div className="barra-cresce h-full rounded-full bg-destaque" style={{ width: `${(total / largest) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
