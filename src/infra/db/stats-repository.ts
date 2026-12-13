import { sql } from "drizzle-orm";
import type { StatsRepository } from "@/domain/stats/ports";
import type { StatsSource } from "@/domain/stats/values";
import type { Tx } from "./client";

// Funções app.stats_* (migrations 0078 e 0079): só o histórico do próprio usuário.
// Recebe a transação do `withUser`, nunca o cliente direto (ADR-003).
// `bigint` chega como texto do driver.
export function createStatsRepository(tx: Tx): StatsRepository {
  return {
    async summary(q) {
      const rows = await tx.execute<{
        period: "current" | "previous" | "undated";
        source_group: StatsSource;
        episodes: number;
        movies: number;
        minutes: string;
        ratings_count: number;
        half_stars_sum: string;
      }>(
        sql`select * from app.stats_summary(${q.bucket}, ${q.from}::date, ${q.to}::date, ${q.prevFrom}::date, ${q.prevTo}::date)`,
      );
      return [...rows].map((r) => ({
        period: r.period,
        source: r.source_group,
        episodes: r.episodes,
        movies: r.movies,
        minutes: Number(r.minutes),
        ratingsCount: r.ratings_count,
        halfStarsSum: Number(r.half_stars_sum),
      }));
    },

    async series(q) {
      const rows = await tx.execute<{
        bucket_start: string;
        source_group: StatsSource;
        episodes: number;
        movies: number;
        minutes: string;
      }>(
        sql`select bucket_start::text as bucket_start, source_group, episodes, movies, minutes from app.stats_series(${q.bucket}, ${q.from}::date, ${q.to}::date)`,
      );
      return [...rows].map((r) => ({
        bucketStart: r.bucket_start,
        source: r.source_group,
        episodes: r.episodes,
        movies: r.movies,
        minutes: Number(r.minutes),
      }));
    },

    async ratings(q) {
      const rows = await tx.execute<{
        source_group: StatsSource;
        half_stars: number;
        total: number;
      }>(
        sql`select * from app.stats_ratings(${q.bucket}, ${q.from}::date, ${q.to}::date)`,
      );
      return [...rows].map((r) => ({
        source: r.source_group,
        halfStars: r.half_stars,
        total: r.total,
      }));
    },

    async ratingsByType(q) {
      const rows = await tx.execute<{
        source_group: StatsSource;
        is_movie: boolean;
        half_stars: number;
        total: number;
      }>(
        sql`select * from app.stats_ratings_by_type(${q.bucket}, ${q.from}::date, ${q.to}::date)`,
      );
      return [...rows].map((r) => ({
        source: r.source_group,
        isMovie: r.is_movie,
        halfStars: r.half_stars,
        total: r.total,
      }));
    },

    async genres(q) {
      const rows = await tx.execute<{
        source_group: StatsSource;
        is_movie: boolean;
        genre_id: string;
        genre_name: string;
        total: number;
      }>(
        sql`select * from app.stats_genres(${q.bucket}, ${q.from}::date, ${q.to}::date)`,
      );
      return [...rows].map((r) => ({
        source: r.source_group,
        isMovie: r.is_movie,
        genreId: r.genre_id,
        genreName: r.genre_name,
        total: r.total,
      }));
    },

    async firstDay() {
      const [row] = await tx.execute<{ day: string | null }>(
        sql`select app.stats_first_day()::text as day`,
      );
      return row?.day ?? null;
    },

    async library() {
      const rows = await tx.execute<{
        status: "watchlist" | "watching" | "paused" | "watched" | "dropped";
        total: number;
      }>(sql`select * from app.stats_library()`);
      return [...rows];
    },
  };
}
