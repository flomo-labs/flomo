// Janelas e baldes das Estatísticas (#562, épica #88). Datas são dias do
// calendário em America/Sao_Paulo, no formato AAAA-MM-DD.

export const STATS_RANGES = ["week", "month", "year", "all"] as const;
export type StatsRange = (typeof STATS_RANGES)[number];

export const STATS_BUCKETS = ["day", "month", "year"] as const;
export type StatsBucket = (typeof STATS_BUCKETS)[number];

// Origem do registro: `app` = live e backfill (inclusive com data informada),
// `imported` = import_*.
export const STATS_SOURCES = ["app", "imported"] as const;
export type StatsSource = (typeof STATS_SOURCES)[number];

// Números de uma origem num período. `episodes` e `movies` contam itens
// únicos; `minutes` soma toda visualização, inclusive rever.
export type StatsTotals = {
  episodes: number;
  movies: number;
  minutes: number;
  ratingsCount: number;
  halfStarsSum: number;
};

export type StatsTotalsBySource = Record<StatsSource, StatsTotals>;

// Um ponto do gráfico: cada visualização conta (rever incluído).
export type StatsSeriesPoint = {
  episodes: number;
  movies: number;
  minutes: number;
};

export type StatsBucketPoint = {
  start: string;
  app: StatsSeriesPoint;
  imported: StatsSeriesPoint;
};

export const EMPTY_TOTALS: StatsTotals = {
  episodes: 0,
  movies: 0,
  minutes: 0,
  ratingsCount: 0,
  halfStarsSum: 0,
};
