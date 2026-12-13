import { bucketStarts, type StatsWindow } from "./window";
import {
  STATS_SOURCES,
  type StatsBucketPoint,
  type StatsSeriesPoint,
  type StatsSource,
} from "./values";

export type StatsSeriesRow = {
  bucketStart: string;
  source: StatsSource;
} & StatsSeriesPoint;

const ZERO: StatsSeriesPoint = { episodes: 0, minutes: 0, movies: 0 };

// Preenche os baldes sem registro com zero, na ordem da janela (a consulta
// devolve só os baldes que têm visualização).
export function fillBuckets(
  window: StatsWindow,
  today: string,
  rows: readonly StatsSeriesRow[],
): StatsBucketPoint[] {
  const first = rows.reduce<string | null>(
    (min, r) => (min === null || r.bucketStart < min ? r.bucketStart : min),
    null,
  );
  const byStart = new Map<string, StatsBucketPoint>();
  for (const start of bucketStarts(window, today, first)) {
    byStart.set(start, { start, app: { ...ZERO }, imported: { ...ZERO } });
  }
  for (const row of rows) {
    const point = byStart.get(row.bucketStart);
    if (!point || !STATS_SOURCES.includes(row.source)) continue;
    point[row.source] = {
      episodes: row.episodes,
      movies: row.movies,
      minutes: row.minutes,
    };
  }
  return [...byStart.values()];
}
