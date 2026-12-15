import { LIBRARY_STATUSES, type LibraryStatus } from "../library/values";
import type { StatsOverview } from "./get-stats";
import {
  STATS_SOURCES,
  type StatsBucketPoint,
  type StatsSeriesPoint,
  type StatsSource,
  type StatsTotalsBySource,
} from "./values";

// Variação em relação ao período anterior: só existe com dados nos dois.
export type StatsDelta = {
  // Percentual inteiro, sempre positivo.
  percent: number;
  direction: "up" | "down" | "flat";
};

export type StatsCountCard = {
  count: number;
  delta: StatsDelta | null;
  // Uma barra por balde, com as origens separadas (a tela as junta ou não).
  buckets: { start: string; app: number; imported: number }[];
};

export type StatsSummaryView = {
  window: StatsOverview["window"];
  includeImported: boolean;
  time: {
    minutes: number;
    delta: StatsDelta | null;
    buckets: { start: string; value: number }[];
  };
  episodes: StatsCountCard;
  movies: StatsCountCard;
  ratings: {
    count: number;
    // Média em estrelas (0,5 a 5); nulo sem nota.
    average: number | null;
    // Posição 0 = meia estrela, 9 = cinco estrelas.
    distribution: number[];
  };
  library: { total: number; byStatus: Record<LibraryStatus, number> };
  // Registros que não cabem em balde (sem data ou com precisão menor).
  undated: number;
  // Sem nada para mostrar (nem visualização, nem título na biblioteca).
  isEmpty: boolean;
};

// Em "Tudo" o resumo mostra só os últimos anos (os gráficos de cada cartão
// ficam legíveis), e o detalhe segue mostrando todos. Os totais não mudam.
export const ALL_RANGE_YEARS_COUNTS = 10;
export const ALL_RANGE_YEARS_TIME = 20;

function lastBuckets<T>(items: T[], range: string, limit: number): T[] {
  return range === "all" ? items.slice(-limit) : items;
}

function delta(current: number, previous: number | null): StatsDelta | null {
  if (previous === null || previous <= 0 || current <= 0) return null;
  const change = ((current - previous) / previous) * 100;
  const percent = Math.round(Math.abs(change));
  if (percent === 0) return { percent: 0, direction: "flat" };
  return { percent, direction: change > 0 ? "up" : "down" };
}

function pick<T>(
  by: Record<StatsSource, T>,
  includeImported: boolean,
  add: (a: T, b: T) => T,
): T {
  return includeImported ? add(by.app, by.imported) : by.app;
}

function countCard(
  overview: StatsOverview,
  includeImported: boolean,
  field: "episodes" | "movies",
): StatsCountCard {
  const sum = (by: StatsTotalsBySource) =>
    pick(by, includeImported, (a, b) => ({
      ...a,
      [field]: a[field] + b[field],
    }))[field];
  const isAll = overview.window.range === "all";
  // Em "Tudo" o total inclui os sem data (como o número do perfil); nas outras
  // janelas eles ficam de fora, junto com os gráficos.
  const count = sum(overview.current) + (isAll ? sum(overview.undated) : 0);
  return {
    count,
    delta: delta(
      sum(overview.current),
      overview.previous && sum(overview.previous),
    ),
    buckets: lastBuckets(
      overview.series.map((p: StatsBucketPoint) => ({
        start: p.start,
        app: p.app[field],
        imported: includeImported ? p.imported[field] : 0,
      })),
      overview.window.range,
      ALL_RANGE_YEARS_COUNTS,
    ),
  };
}

// Reduz a consulta única do resumo ao que os cartões mostram, com o
// interruptor "Incluir importados" aplicado (desligado: só registros do app).
export function buildSummaryView(
  overview: StatsOverview,
  includeImported: boolean,
): StatsSummaryView {
  const isAll = overview.window.range === "all";
  const minutesOf = (by: StatsTotalsBySource) =>
    pick(by, includeImported, (a, b) => ({
      ...a,
      minutes: a.minutes + b.minutes,
    })).minutes;
  const minutes =
    minutesOf(overview.current) + (isAll ? minutesOf(overview.undated) : 0);
  const point = (p: StatsSeriesPoint) => p.minutes;

  const distribution = Array.from({ length: 10 }, () => 0);
  for (const row of overview.ratings) {
    if (!STATS_SOURCES.includes(row.source)) continue;
    if (row.source === "imported" && !includeImported) continue;
    if (row.halfStars >= 1 && row.halfStars <= 10) {
      distribution[row.halfStars - 1] += row.total;
    }
  }
  const ratingsCount = distribution.reduce((a, b) => a + b, 0);
  const halfSum = distribution.reduce((s, n, i) => s + n * (i + 1), 0);

  const byStatus = overview.library;
  const libraryTotal = LIBRARY_STATUSES.reduce((s, k) => s + byStatus[k], 0);

  const undatedOf = (field: "episodes" | "movies") =>
    pick(overview.undated, includeImported, (a, b) => ({
      ...a,
      [field]: a[field] + b[field],
    }))[field];
  const undated = isAll ? 0 : undatedOf("episodes") + undatedOf("movies");

  const episodes = countCard(overview, includeImported, "episodes");
  const movies = countCard(overview, includeImported, "movies");
  return {
    window: overview.window,
    includeImported,
    time: {
      minutes,
      delta: delta(
        minutesOf(overview.current),
        overview.previous && minutesOf(overview.previous),
      ),
      buckets: lastBuckets(
        overview.series.map((p) => ({
          start: p.start,
          value: point(p.app) + (includeImported ? point(p.imported) : 0),
        })),
        overview.window.range,
        ALL_RANGE_YEARS_TIME,
      ),
    },
    episodes,
    movies,
    ratings: {
      count: ratingsCount,
      average: ratingsCount > 0 ? halfSum / ratingsCount / 2 : null,
      distribution,
    },
    library: { total: libraryTotal, byStatus },
    undated,
    isEmpty:
      libraryTotal === 0 &&
      episodes.count === 0 &&
      movies.count === 0 &&
      minutes === 0,
  };
}
