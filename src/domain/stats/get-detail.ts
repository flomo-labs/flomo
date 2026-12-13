import type {
  StatsGenreRow,
  StatsRatingByTypeRow,
  StatsRepository,
} from "./ports";
import type { StatsRange, StatsSource } from "./values";
import { buildWindow, todayInSaoPaulo, type StatsWindow } from "./window";

export const TOP_GENRES = 6;

export type StatsDetail = {
  window: StatsWindow;
  // Notas por meia estrela, tipo e origem.
  ratings: StatsRatingByTypeRow[];
  // Gêneros por tipo e origem, do mais visto ao menos (sem corte).
  genres: StatsGenreRow[];
};

// Detalhe das Estatísticas (#859): notas por tipo e gêneros da mesma janela
// do resumo. A tela soma as origens conforme o interruptor.
export async function getStatsDetail(
  repo: StatsRepository,
  input: { range: StatsRange; offset?: number; now?: Date },
): Promise<StatsDetail> {
  const today = todayInSaoPaulo(input.now ?? new Date());
  const window = buildWindow(input.range, today, input.offset ?? 0);
  const query = { bucket: window.bucket, from: window.from, to: window.to };
  const [ratings, genres] = await Promise.all([
    repo.ratingsByType(query),
    repo.genres(query),
  ]);
  return { window, ratings, genres };
}

// Distribuição das notas de um tipo: 10 posições (meia estrela a 5 estrelas).
export function ratingDistribution(
  rows: StatsRatingByTypeRow[],
  isMovie: boolean,
  sources: readonly StatsSource[],
): number[] {
  const out = Array.from({ length: 10 }, () => 0);
  for (const r of rows) {
    if (r.isMovie !== isMovie || !sources.includes(r.source)) continue;
    if (r.halfStars >= 1 && r.halfStars <= 10) out[r.halfStars - 1] += r.total;
  }
  return out;
}

// Gêneros mais vistos de um tipo, até `limit`. Título visto no app e
// importado conta nas duas origens, então a soma pode contá-lo duas vezes.
export function topGenres(
  rows: StatsGenreRow[],
  isMovie: boolean,
  sources: readonly StatsSource[],
  limit = TOP_GENRES,
): { genreId: string; name: string; total: number }[] {
  const byGenre = new Map<string, { name: string; total: number }>();
  for (const r of rows) {
    if (r.isMovie !== isMovie || !sources.includes(r.source)) continue;
    const cur = byGenre.get(r.genreId) ?? { name: r.genreName, total: 0 };
    cur.total += r.total;
    byGenre.set(r.genreId, cur);
  }
  return [...byGenre.entries()]
    .map(([genreId, v]) => ({ genreId, ...v }))
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, "pt-BR"))
    .slice(0, limit);
}
