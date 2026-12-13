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
  // Primeiro dia com data (AAAA-MM-DD), nulo sem registro com data.
  firstDay(): Promise<string | null>;
  library(): Promise<{ status: LibraryStatus; total: number }[]>;
}
