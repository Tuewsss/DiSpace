import { locale } from "../i18n";

const UNITS = ["B", "KB", "MB", "GB", "TB", "PB"] as const;

/** One `Intl` formatter per locale, made on first use (the language can change while running). */
function perLocale<F>(make: (locale: string) => F): () => F {
  const cache = new Map<string, F>();
  return () => {
    const current = locale();
    let formatter = cache.get(current);
    if (formatter === undefined) {
      formatter = make(current);
      cache.set(current, formatter);
    }
    return formatter;
  };
}

const oneDecimal = perLocale((l) => new Intl.NumberFormat(l, { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
const integer = perLocale((l) => new Intl.NumberFormat(l, { maximumFractionDigits: 0 }));

/** Formats a byte count, e.g. `51755117363` → `"48,2 GB"` in pt-BR (base 1024). */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 1024) {
    return `${integer().format(Math.max(0, bytes || 0))} B`;
  }
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${oneDecimal().format(value)} ${UNITS[unit]}`;
}

/**
 * Shorter `formatBytes` for tight spots: three significant digits, e.g. `"456 GB"`,
 * `"48,2 GB"`, `"9,4 MB"`.
 */
export function formatBytesShort(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 1024) return formatBytes(bytes);
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024;
    unit++;
  }
  // Same rounding as formatBytes, so "99,96 GB" shows as "100 GB" in both.
  const rounded = Math.round(value * 10) / 10;
  return rounded >= 100 ? `${integer().format(Math.round(value))} ${UNITS[unit]}` : formatBytes(bytes);
}

/** Formats a duration, e.g. `23400` → `"23,4 s"`, `65000` → `"1 min 05 s"`. */
export function formatDuration(ms: number): string {
  const seconds = Math.max(0, ms) / 1000;
  if (seconds < 60) return `${oneDecimal().format(seconds)} s`;
  const whole = Math.floor(seconds);
  const minutes = Math.floor(whole / 60);
  return `${minutes} min ${String(whole % 60).padStart(2, "0")} s`;
}

/** Formats a duration as a stopwatch, e.g. `14000` → `"00:14"`, `3725000` → `"1:02:05"`. */
export function formatClock(ms: number): string {
  const whole = Math.floor(Math.max(0, ms) / 1000);
  const hours = Math.floor(whole / 3600);
  const mmss = `${String(Math.floor(whole / 60) % 60).padStart(2, "0")}:${String(whole % 60).padStart(2, "0")}`;
  return hours > 0 ? `${hours}:${mmss}` : mmss;
}

/**
 * Shortens a long path in the middle, keeping its start and its last part:
 * `C:\Users\Mateus\AppData\Local\Packages\…\LocalCache`. Returns `path` when it fits in `max`.
 */
export function shortenPath(path: string, max: number): string {
  if (path.length <= max) return path;
  const parts = path.split(/[\\/]/).filter((p) => p !== "");
  const tail = parts.pop() ?? "";
  if (tail.length + 2 >= max) return `…${path.slice(-(max - 1))}`;
  const head: string[] = [];
  for (const part of parts) {
    if ([...head, part].join("\\").length + tail.length + 3 > max) break;
    head.push(part);
  }
  return head.length === 0 ? `…\\${tail}` : `${head.join("\\")}\\…\\${tail}`;
}

/**
 * Turns a message into a sentence: first letter in upper case and a final period, e.g.
 * `"o caminho não existe mais"` → `"O caminho não existe mais."`. Error texts from the
 * back end start in lower case so they also read well after "Não deu para …:".
 */
export function sentence(text: string): string {
  const trimmed = text.trim().replace(/^Error:\s*/, "");
  if (trimmed === "") return trimmed;
  const capitalized = trimmed[0].toUpperCase() + trimmed.slice(1);
  return /[.!?…)]$/.test(capitalized) ? capitalized : `${capitalized}.`;
}

/** Formats an integer with thousands separators, e.g. `1020000` → `"1.020.000"` in pt-BR. */
export function formatCount(n: number): string {
  return integer().format(n);
}

/** Formats `part / whole` as a percentage, e.g. `"12,5%"`; tiny non-zero values show `"<0,1%"`. */
export function formatPercent(part: number, whole: number): string {
  if (whole <= 0) return "—";
  const pct = (part / whole) * 100;
  if (pct > 0 && pct < 0.1) return `<${oneDecimal().format(0.1)}%`;
  return `${oneDecimal().format(pct)}%`;
}

const dateFormat = perLocale((l) => new Intl.DateTimeFormat(l, { dateStyle: "short" }));

/** Formats a unix timestamp in seconds as a short date, e.g. `"14/12/2026"` in pt-BR. */
export function formatDate(unixSeconds: number | null): string {
  return unixSeconds === null ? "" : dateFormat().format(new Date(unixSeconds * 1000));
}

const dateTimeFormat = perLocale(
  (l) => new Intl.DateTimeFormat(l, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }),
);

/** "17/12, 14:02" in pt-BR. */
export function formatDateTime(unixSeconds: number): string {
  return dateTimeFormat().format(new Date(unixSeconds * 1000));
}

/** A size change with its sign: "+1,2 GB", "−300 MB" (true minus sign). */
export function formatDelta(bytes: number): string {
  if (bytes === 0) return "0 B";
  return `${bytes > 0 ? "+" : "−"}${formatBytes(Math.abs(bytes))}`;
}

/** A path without the user folder, which every user path repeats: "C:\Users\ana\AppData\Local\Temp" → "AppData\Local\Temp". */
export function withoutUserFolder(path: string): string {
  return path.replace(/^[a-z]:\\users\\[^\\]+\\/i, "");
}

/** Joins a folder path and a child name with a single Windows separator. */
export function joinPath(folder: string, name: string): string {
  return /[\\/]$/.test(folder) ? folder + name : `${folder}\\${name}`;
}
