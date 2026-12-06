import type { ImportEpisodeItem, ImportMovieItem } from "@/contracts/import";

// O TV Time guarda o momento do clique, não de quando a pessoa viu. Marcações
// em lote (várias no mesmo minuto) e picos de cadastro não dizem nada sobre
// quando foi visto: viram "sem data". Limites calibrados com amostras reais
// medidas fora do repositório; ajustar aqui.
export const EPISODE_PEAK_PER_MINUTE = 5;
export const MOVIE_PEAK_PER_DAY = 5;

type Dated = Pick<
  ImportEpisodeItem | ImportMovieItem,
  "watchedAt" | "precision"
>;

// Converte data do arquivo para ISO UTC. Sem fuso, assume UTC. Data inválida,
// no futuro ou o placeholder `0001-01-01` viram `null`.
export function toIsoUtc(raw: unknown, now: Date): string | null {
  if (typeof raw !== "string" || raw.trim() === "") return null;
  let s = raw.trim().replace(" ", "T");
  if (!/(Z|[+-]\d{2}:?\d{2})$/.test(s)) s += "Z";
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return null;
  if (d.getUTCFullYear() < 1900 || d.getTime() > now.getTime()) return null;
  return d.toISOString();
}

// Marca como "sem data" os itens que caem em picos. Não altera a entrada.
export function applyPeakPolicy<T extends Dated>(
  items: T[],
  bucket: (item: T) => string | null,
  limit: number,
): T[] {
  const counts = new Map<string, number>();
  for (const it of items) {
    const key = it.watchedAt ? bucket(it) : null;
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return items.map((it) => {
    const key = it.watchedAt ? bucket(it) : null;
    if (key && (counts.get(key) ?? 0) >= limit) {
      return { ...it, watchedAt: null, precision: "unknown" as const };
    }
    return it;
  });
}

export const minuteBucket = (it: Dated) => it.watchedAt?.slice(0, 16) ?? null;
export const dayBucket = (it: Dated) => it.watchedAt?.slice(0, 10) ?? null;
