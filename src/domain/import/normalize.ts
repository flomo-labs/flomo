// Auxiliares comuns dos parsers de importação (#222).

// Limites do contrato (src/contracts/import.ts): fora deles o item é pulado.
export const MAX_ID = 2_000_000_000;
export const MAX_SEASON = 1000;
export const MAX_EPISODE = 100_000;

export function posInt(v: unknown): number | null {
  const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
  return typeof n === "number" && Number.isInteger(n) && n > 0 && n <= MAX_ID
    ? n
    : null;
}

export function nonNegInt(v: unknown, max: number): number | null {
  const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
  return typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= max
    ? n
    : null;
}

export function cleanText(v: unknown): string | null {
  return typeof v === "string" && v.trim() !== ""
    ? v.trim().slice(0, 300)
    : null;
}

export function dedupe<T extends { watchedAt: string | null }>(
  items: T[],
  key: (item: T) => string,
): T[] {
  const best = new Map<string, T>();
  for (const it of items) {
    const k = key(it);
    const cur = best.get(k);
    if (
      !cur ||
      (it.watchedAt && (!cur.watchedAt || it.watchedAt < cur.watchedAt))
    ) {
      best.set(k, it);
    }
  }
  return [...best.values()];
}
