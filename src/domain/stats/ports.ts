import type { LibraryStatus } from "../library/values";
import type { StatsSeriesRow } from "./fill-buckets";
import type { StatsBucket, StatsSource, StatsTotals } from "./values";

export type StatsSummaryRow = {
  period: "current" | "previous" | "undated";
  source: StatsSource;
} & StatsTotals;

export type StatsRatingRow = {
  source: StatsSource;
  halfStars: number;
  total: number;
};

// Nota por meia estrela, tipo (filme ou episódio) e origem.
export type StatsRatingByTypeRow = StatsRatingRow & { isMovie: boolean };

// Títulos distintos vistos na janela por gênero, tipo e origem.
export type StatsGenreRow = {
  source: StatsSource;
  isMovie: boolean;
  genreId: string;
  genreName: string;
  total: number;
};

export type StatsQuery = {
  bucket: StatsBucket;
  from: string | null;
  to: string | null;
};

// Porta das consultas das Estatísticas (funções app.stats_*, migration 0078),
// implementada em infra/ dentro do `withUser`: só o histórico do próprio
// usuário.
export interface StatsRepository {
  summary(
    query: StatsQuery & { prevFrom: string | null; prevTo: string | null },
  ): Promise<StatsSummaryRow[]>;
  series(query: StatsQuery): Promise<StatsSeriesRow[]>;
  ratings(query: StatsQuery): Promise<StatsRatingRow[]>;
  // Detalhe (migration 0080): notas por tipo e gêneros mais vistos.
  ratingsByType(query: StatsQuery): Promise<StatsRatingByTypeRow[]>;
  genres(query: StatsQuery): Promise<StatsGenreRow[]>;
  // Primeiro dia com data (AAAA-MM-DD), nulo sem registro com data.
  firstDay(): Promise<string | null>;
  library(): Promise<{ status: LibraryStatus; total: number }[]>;
}

// Título entre os mais assistidos do ano. `views` conta cada visualização.
export type RecapTitleRow = {
  titleId: string;
  isMovie: boolean;
  name: string;
  posterPath: string | null;
  views: number;
  minutes: number;
};

// Porta do Resumo do ano (#459): as consultas das Estatísticas mais o ranking
// de títulos, que devolve até `limit` séries e até `limit` filmes, em ordem.
export interface YearRecapRepository extends Pick<
  StatsRepository,
  "summary" | "series" | "genres"
> {
  topTitles(query: { year: number; limit: number }): Promise<RecapTitleRow[]>;
}
