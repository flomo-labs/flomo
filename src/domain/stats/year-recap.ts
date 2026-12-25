import { fillBuckets } from "./fill-buckets";
import { topGenres } from "./get-detail";
import type { RecapTitleRow, YearRecapRepository } from "./ports";
import { STATS_SOURCES, type StatsSeriesPoint } from "./values";
import { buildWindow, todayInSaoPaulo } from "./window";

export const RECAP_TOP_TITLES = 5;

export type YearRecap = {
  year: number;
  // Itens vistos no ano, únicos por origem como nas Estatísticas (um item
  // marcado no app e também importado conta duas vezes), e minutos de toda
  // visualização.
  episodes: number;
  movies: number;
  minutes: number;
  // Doze meses, de janeiro a dezembro, com zero nos meses sem registro. Cada
  // visualização conta, então a soma dos meses pode passar do total do ano.
  months: ({ start: string } & StatsSeriesPoint)[];
  // Gêneros mais vistos, do mais visto ao menos.
  genres: {
    series: ReturnType<typeof topGenres>;
    movies: ReturnType<typeof topGenres>;
  };
  // Séries pelo tempo assistido, filmes pelo número de vezes.
  topSeries: RecapTitleRow[];
  topMovies: RecapTitleRow[];
};

// Resumo do ano do próprio usuário (#459). Junta o que foi marcado no app e o
// importado, só com registros cuja data cai num mês do ano, como a janela
// "Ano" das Estatísticas. Ano ausente ou inválido vira o ano atual.
export async function getYearRecap(
  repo: YearRecapRepository,
  input: { year?: number; now?: Date } = {},
): Promise<YearRecap> {
  const today = todayInSaoPaulo(input.now ?? new Date());
  const thisYear = Number(today.slice(0, 4));
  const year =
    input.year !== undefined &&
    Number.isInteger(input.year) &&
    input.year >= 1900 &&
    input.year <= thisYear
      ? input.year
      : thisYear;
  const window = buildWindow("year", today, year - thisYear);
  const query = { bucket: window.bucket, from: window.from, to: window.to };

  const [summary, series, genres, titles] = await Promise.all([
    repo.summary({ ...query, prevFrom: null, prevTo: null }),
    repo.series(query),
    repo.genres(query),
    repo.topTitles({ year, limit: RECAP_TOP_TITLES }),
  ]);

  const current = summary.filter((r) => r.period === "current");
  const total = (key: "episodes" | "movies" | "minutes") =>
    current.reduce((sum, r) => sum + r[key], 0);

  return {
    year,
    episodes: total("episodes"),
    movies: total("movies"),
    minutes: total("minutes"),
    months: fillBuckets(window, today, series).map(
      ({ start, app, imported }) => ({
        start,
        episodes: app.episodes + imported.episodes,
        movies: app.movies + imported.movies,
        minutes: app.minutes + imported.minutes,
      }),
    ),
    genres: {
      series: topGenres(genres, false, STATS_SOURCES),
      movies: topGenres(genres, true, STATS_SOURCES),
    },
    topSeries: titles.filter((t) => !t.isMovie),
    topMovies: titles.filter((t) => t.isMovie),
  };
}
