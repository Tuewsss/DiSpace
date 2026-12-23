// Cloudflare Pages Function para /video/*. O Pages ignora o cabeçalho Range e manda o arquivo inteiro
// (200), mas o Safari só toca vídeo de servidor que entrega em partes (206). Aqui o pedaço pedido é
// recortado do arquivo publicado; todo o resto do site continua servido direto, sem passar por função.

interface Context {
  request: Request;
  env: { ASSETS: { fetch: (request: Request) => Promise<Response> } };
}

/** Primeiro e último byte pedidos; "invalid" se começa depois do fim; null para mandar tudo. */
function parseRange(header: string, size: number): { start: number; end: number } | "invalid" | null {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match || (match[1] === "" && match[2] === "")) return null;
  if (match[1] === "") {
    // "bytes=-500": os últimos 500 bytes.
    const length = Number(match[2]);
    return length === 0 ? "invalid" : { start: Math.max(size - length, 0), end: size - 1 };
  }
  const start = Number(match[1]);
  const end = match[2] === "" ? size - 1 : Math.min(Number(match[2]), size - 1);
  if (start >= size) return "invalid";
  return end < start ? null : { start, end };
}

export async function onRequest({ request, env }: Context): Promise<Response> {
  const range = request.headers.get("Range");
  const ifRange = request.headers.get("If-Range");
  const forward = new Headers(request.headers);
  forward.delete("Range");
  forward.delete("If-Range");
  const asset = await env.ASSETS.fetch(new Request(request.url, { method: request.method, headers: forward }));

  // 304, 404 e afins seguem como vieram.
  if (asset.status !== 200) return asset;
  const headers = new Headers(asset.headers);
  headers.set("Accept-Ranges", "bytes");
  // If-Range de uma versão antiga: o arquivo mudou, então vai inteiro.
  const changed = ifRange !== null && ifRange !== asset.headers.get("ETag");
  if (request.method !== "GET" || range === null || changed) return new Response(asset.body, { status: 200, headers });

  const file = await asset.arrayBuffer();
  const part = parseRange(range, file.byteLength);
  if (part === null) return new Response(file, { status: 200, headers });
  if (part === "invalid") {
    return new Response(null, { status: 416, headers: { "Accept-Ranges": "bytes", "Content-Range": `bytes */${file.byteLength}` } });
  }
  const body = file.slice(part.start, part.end + 1);
  headers.set("Content-Range", `bytes ${part.start}-${part.end}/${file.byteLength}`);
  headers.set("Content-Length", String(body.byteLength));
  return new Response(body, { status: 206, headers });
}
