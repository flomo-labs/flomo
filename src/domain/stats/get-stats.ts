import { LIBRARY_STATUSES, type LibraryStatus } from "../library/values";
import { fillBuckets } from "./fill-buckets";
import type { StatsRepository, StatsRatingRow } from "./ports";
import {
  EMPTY_TOTALS,
  STATS_SOURCES,
  type StatsBucketPoint,
  type StatsRange,
  type StatsTotalsBySource,
} from "./values";
import {
  buildWindow,
  elapsedDays,
  todayInSaoPaulo,
  type StatsWindow,
} from "./window";

export type StatsOverview = {
  window: StatsWindow;
  // Itens únicos e minutos de toda visualização, por origem. A tela soma as
  // origens (ou só `app`, com o interruptor desligado).
  current: StatsTotalsBySource;
  // Janela anterior; nulo em "Tudo".
  previous: StatsTotalsBySource | null;
  // Registros que não cabem em balde (sem data ou com precisão menor).
  undated: StatsTotalsBySource;
  // Dias já passados da janela, base da média por dia.
  elapsedDays: number;
  series: StatsBucketPoint[];
  // Notas por meia estrela (1 a 10) e origem.
  ratings: StatsRatingRow[];
  library: Record<LibraryStatus, number>;
};

function emptyBySource(): StatsTotalsBySource {
  return { app: { ...EMPTY_TOTALS }, imported: { ...EMPTY_TOTALS } };
}

// Consulta única do resumo e dos gráficos (cartões e detalhe). `offset` é o
// número de períodos para trás (0 = atual).
export async function getStatsOverview(
  repo: StatsRepository,
  input: { range: StatsRange; offset?: number; now?: Date },
): Promise<StatsOverview> {
  const today = todayInSaoPaulo(input.now ?? new Date());
  const window = buildWindow(input.range, today, input.offset ?? 0);
  const query = { bucket: window.bucket, from: window.from, to: window.to };

  const [summary, seriesRows, ratings, libraryRows] = await Promise.all([
    repo.summary({
      ...query,
      prevFrom: window.prevFrom,
      prevTo: window.prevTo,
    }),
    repo.series(query),
    repo.ratings(query),
    repo.library(),
  ]);

  const current = emptyBySource();
  const undated = emptyBySource();
  const previous = window.prevTo ? emptyBySource() : null;
  for (const { period, source, ...totals } of summary) {
    if (!STATS_SOURCES.includes(source)) continue;
    const target =
      period === "current"
        ? current
        : period === "undated"
          ? undated
          : previous;
    if (target) target[source] = totals;
  }

  const first = seriesRows.reduce<string | null>(
    (min, r) => (min === null || r.bucketStart < min ? r.bucketStart : min),
    null,
  );
  const library = Object.fromEntries(
    LIBRARY_STATUSES.map((s) => [s, 0]),
  ) as Record<LibraryStatus, number>;
  for (const row of libraryRows) library[row.status] = row.total;

  return {
    window,
    current,
    previous,
    undated,
    elapsedDays: elapsedDays(window, today, first),
    series: fillBuckets(window, today, seriesRows),
    ratings,
    library,
  };
}
