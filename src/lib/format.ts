const UNITS = ["B", "KB", "MB", "GB", "TB", "PB"] as const;

const oneDecimal = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const integer = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });

/** Formats a byte count in pt-BR, e.g. `51755117363` → `"48,2 GB"` (base 1024). */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 1024) {
    return `${integer.format(Math.max(0, bytes || 0))} B`;
  }
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${oneDecimal.format(value)} ${UNITS[unit]}`;
}

/** Formats a duration in pt-BR, e.g. `23400` → `"23,4 s"`, `65000` → `"1 min 05 s"`. */
export function formatDuration(ms: number): string {
  const seconds = Math.max(0, ms) / 1000;
  if (seconds < 60) return `${oneDecimal.format(seconds)} s`;
  const whole = Math.floor(seconds);
  const minutes = Math.floor(whole / 60);
  return `${minutes} min ${String(whole % 60).padStart(2, "0")} s`;
}

/** Formats an integer with pt-BR thousands separators, e.g. `1020000` → `"1.020.000"`. */
export function formatCount(n: number): string {
  return integer.format(n);
}
