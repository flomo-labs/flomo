import type { StatsDetail } from "./get-detail";
import { ratingDistribution, topGenres } from "./get-detail";
import type { StatsOverview } from "./get-stats";
import { buildSummaryView, type StatsDelta } from "./summary-view";
import type { StatsSource } from "./values";

// Blocos do resumo que abrem um detalhe (`/estatisticas/[bloco]`).
export const STATS_BLOCKS = ["tempo", "episodios", "filmes", "notas"] as const;
export type StatsBlock = (typeof STATS_BLOCKS)[number];

export function parseBlock(value: string): StatsBlock | null {
  return STATS_BLOCKS.find((b) => b === value) ?? null;
}

export type StatsRatingsView = {
  isMovie: boolean;
  count: number;
  // Média em estrelas (0,5 a 5); nula sem nota.
  average: number | null;
  // Posição 0 = meia estrela, 9 = cinco estrelas.
  distribution: number[];
};

export type StatsGenresView = {
  isMovie: boolean;
  items: { genreId: string; name: string; total: number }[];
};

export type StatsDetailView = {
  block: StatsBlock;
  window: StatsOverview["window"];
  includeImported: boolean;
  // Número do bloco: minutos (tempo) ou visualizações; nulo em "notas".
  total: number | null;
  delta: StatsDelta | null;
  // Média por dia do período, nula em "Tudo" e em "notas".
  perDay: number | null;
  // Barras por balde, com as origens separadas. Vazio em "notas".
  buckets: { start: string; app: number; imported: number }[];
  hasImportedBuckets: boolean;
  // Registros sem data, que não entram nas barras.
  undated: number;
  ratings: StatsRatingsView[];
  genres: StatsGenresView[];
  // Sem nada a mostrar no período: a tela diz isso em vez de gráficos zerados.
  isEmpty: boolean;
};

function ratingsView(
  rows: StatsDetail["ratings"],
  isMovie: boolean,
  sources: readonly StatsSource[],
): StatsRatingsView {
  const distribution = ratingDistribution(rows, isMovie, sources);
  const count = distribution.reduce((a, b) => a + b, 0);
  const halfSum = distribution.reduce((s, n, i) => s + n * (i + 1), 0);
  return {
    isMovie,
    count,
    average: count > 0 ? halfSum / count / 2 : null,
    distribution,
  };
}

// Detalhe de um bloco do resumo, com o interruptor "Incluir importados"
// aplicado (desligado: só registros do app). Parte do mesmo resumo da tela
// anterior, então os totais e as variações batem com os cartões.
export function buildDetailView(
  block: StatsBlock,
  overview: StatsOverview,
  detail: StatsDetail,
  includeImported: boolean,
): StatsDetailView {
  const summary = buildSummaryView(overview, includeImported);
  const sources: StatsSource[] = includeImported
    ? ["app", "imported"]
    : ["app"];
  const { window } = overview;

  const field =
    block === "tempo" ? "minutes" : block === "filmes" ? "movies" : "episodes";
  const hasBuckets = block !== "notas";
  const buckets = hasBuckets
    ? overview.series.map((p) => ({
        start: p.start,
        app: p.app[field],
        imported: includeImported ? p.imported[field] : 0,
      }))
    : [];
  const card =
    block === "tempo"
      ? summary.time
      : block === "filmes"
        ? summary.movies
        : block === "episodios"
          ? summary.episodes
          : null;
  const total = card ? ("minutes" in card ? card.minutes : card.count) : null;

  // Média por dia: o número do bloco pelos dias já decorridos do período
  // (o atual ainda não terminou). Nunca em "Tudo" nem em "notas".
  const windowTotal = buckets.reduce((s, b) => s + b.app + b.imported, 0);
  const perDay =
    total !== null && window.range !== "all" && overview.elapsedDays > 0
      ? total / overview.elapsedDays
      : null;

  const wantsMovies = block === "filmes" || block === "notas";
  const wantsEpisodes = block === "episodios" || block === "notas";
  const types = [
    ...(wantsEpisodes ? [false] : []),
    ...(wantsMovies ? [true] : []),
  ];
  const ratings = types.map((isMovie) =>
    ratingsView(detail.ratings, isMovie, sources),
  );
  const genres =
    block === "notas" || block === "tempo"
      ? []
      : types.map((isMovie) => ({
          isMovie,
          items: topGenres(detail.genres, isMovie, sources),
        }));

  const isEmpty =
    block === "notas"
      ? ratings.every((r) => r.count === 0)
      : (total ?? 0) === 0 && windowTotal === 0 && summary.undated === 0;
  return {
    block,
    window,
    includeImported,
    total,
    delta: card ? card.delta : null,
    perDay,
    buckets,
    hasImportedBuckets: buckets.some((b) => b.imported > 0),
    undated: hasBuckets ? summary.undated : 0,
    ratings,
    genres,
    isEmpty,
  };
}
