// Cloudflare Pages Function para /api/downloads: conta os cliques em "Baixar" por região (tabela em
// db/downloads.sql). Só existe um contador por mês e região: IP, cidade, navegador e horário nunca são
// gravados nem vão para log. Sem o banco ou com erro nele, o site segue normal, só sem o gráfico.

interface Statement {
  bind: (...values: string[]) => Statement;
  run: () => Promise<unknown>;
  all: <T>() => Promise<{ results: T[] }>;
}

interface Context {
  request: Request & { cf?: { country?: string; continent?: string } };
  env: { DB?: { prepare: (sql: string) => Statement } };
}

const CONTINENTS = new Map([
  ["SA", "south-america"],
  ["NA", "north-america"],
  ["EU", "europe"],
  ["AS", "asia"],
  ["AF", "africa"],
  ["OC", "oceania"],
]);

/** Região de quem clicou. "XX" é país desconhecido e "T1" é a rede Tor. */
function regionOf(cf: Context["request"]["cf"]): string {
  const country = cf?.country;
  if (!country || country === "XX" || country === "T1") return "other";
  if (country === "BR") return "brazil";
  return CONTINENTS.get(cf?.continent ?? "") ?? "other";
}

export async function onRequestPost({ request, env }: Context): Promise<Response> {
  const sameSite = request.headers.get("Origin") === new URL(request.url).origin;
  if (sameSite && env.DB) {
    try {
      await env.DB.prepare(
        "INSERT INTO downloads (month, region, total) VALUES (?, ?, 1) ON CONFLICT(month, region) DO UPDATE SET total = total + 1",
      )
        .bind(new Date().toISOString().slice(0, 7), regionOf(request.cf))
        .run();
    } catch {
      // Perder uma contagem não importa: o download já começou, direto do GitHub.
    }
  }
  return new Response(null, { status: 204 });
}

export async function onRequestGet({ env }: Context): Promise<Response> {
  if (!env.DB) return new Response(null, { status: 503 });
  try {
    const { results } = await env.DB.prepare(
      "SELECT region, SUM(total) AS total, MIN(month) AS first FROM downloads GROUP BY region",
    ).all<{ region: string; total: number; first: string }>();
    const since = results.map((row) => row.first).sort()[0] ?? null;
    const regions = results.map(({ region, total }) => ({ region, total }));
    return Response.json({ since, regions }, { headers: { "Cache-Control": "public, max-age=300" } });
  } catch {
    return new Response(null, { status: 503 });
  }
}
