import { useEffect, useState } from "react";
import { tr } from "./i18n";

// Contador de cliques em "Baixar" por região. A função que conta é functions/api/downloads.ts.

const ENDPOINT = "/api/downloads";
const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];

let counted = false;

/** Soma um download, no máximo um por carregamento da página. O clique nunca espera nem depende disto. */
export function countDownload(): void {
  if (counted || LOCAL_HOSTS.includes(location.hostname)) return;
  counted = true;
  try {
    navigator.sendBeacon(ENDPOINT);
  } catch {
    // Sem contagem; o download segue igual.
  }
}

const REGION_NAMES = {
  brazil: tr("Brasil", "Brazil"),
  "south-america": tr("América do Sul (sem o Brasil)", "South America (except Brazil)"),
  "north-america": tr("América do Norte e Central", "North and Central America"),
  europe: tr("Europa", "Europe"),
  asia: tr("Ásia", "Asia"),
  africa: tr("África", "Africa"),
  oceania: tr("Oceania", "Oceania"),
  other: tr("Outros", "Other"),
};

type RegionId = keyof typeof REGION_NAMES;

const isRegion = (id: unknown): id is RegionId => typeof id === "string" && Object.keys(REGION_NAMES).includes(id);

export interface RegionTotal {
  id: RegionId;
  name: string;
  total: number;
}

export interface Downloads {
  /** Primeiro mês contado, "2027-01". */
  since: string;
  total: number;
  /** Da maior para a menor, com "Outros" no fim. Só regiões com downloads. */
  regions: RegionTotal[];
}

/** Resposta da função validada, ou null se vier vazia ou fora do formato. */
function parseDownloads(data: unknown): Downloads | null {
  if (typeof data !== "object" || data === null) return null;
  const { since, regions } = data as Record<string, unknown>;
  if (typeof since !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(since) || !Array.isArray(regions)) return null;
  const list: RegionTotal[] = [];
  for (const item of regions as unknown[]) {
    if (typeof item !== "object" || item === null) return null;
    const { region, total } = item as Record<string, unknown>;
    if (!isRegion(region)) return null;
    if (typeof total !== "number" || !Number.isSafeInteger(total) || total < 0) return null;
    if (total > 0) list.push({ id: region, name: REGION_NAMES[region], total });
  }
  list.sort((a, b) => Number(a.id === "other") - Number(b.id === "other") || b.total - a.total);
  return { since, total: list.reduce((sum, r) => sum + r.total, 0), regions: list };
}

/** Downloads por região, ou null enquanto carrega e em qualquer erro. */
export function useDownloads(): Downloads | null {
  const [downloads, setDownloads] = useState<Downloads | null>(null);
  useEffect(() => {
    let alive = true;
    fetch(ENDPOINT)
      .then((res) => (res.ok ? (res.json() as Promise<unknown>) : null))
      .then((data) => alive && setDownloads(parseDownloads(data)))
      .catch(() => undefined); // sem dados, a seção não aparece
    return () => {
      alive = false;
    };
  }, []);
  return downloads;
}
