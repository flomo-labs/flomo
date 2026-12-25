import { sql } from "drizzle-orm";
import { CATALOG_LOCALE } from "@/domain/catalog/types";
import type {
  StatsRepository,
  YearRecapRepository,
} from "@/domain/stats/ports";
import type { StatsSource } from "@/domain/stats/values";
import type { Tx } from "./client";

// Funções app.stats_* (migrations 0078 e 0080): só o histórico do próprio usuário.
// Recebe a transação do `withUser`, nunca o cliente direto (ADR-003).
// `bigint` chega como texto do driver.
export function createStatsRepository(
  tx: Tx,
): StatsRepository & YearRecapRepository {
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

    // Sem função no banco: lê direto, pelo RLS, com os mesmos filtros de
    // `app.stats_events` no balde mês (0078).
    async topTitles({ year, limit }) {
      const rows = await tx.execute<{
        title_id: string;
        is_movie: boolean;
        name: string;
        poster_path: string | null;
        views: number;
        minutes: string;
      }>(sql`
        with totals as (
          select
            we.title_id,
            we.episode_id is null as is_movie,
            count(*)::integer as views,
            coalesce(sum(
              case
                when we.episode_id is null then coalesce(t.runtime, 0)
                else coalesce(e.runtime, t.runtime, 0)
              end
            ), 0)::bigint as minutes,
            max(we.rating_half_stars) as best_rating,
            max(we.watched_at) as last_at
          from public.watch_events we
          join public.user_titles ut
            on ut.user_id = we.user_id and ut.title_id = we.title_id and not ut.hidden
          join public.titles t on t.id = we.title_id
          left join public.episodes e on e.id = we.episode_id
          where we.user_id = app.current_user_id()
            and (we.source in ('live', 'backfill') or we.source like 'import\\_%')
            and (we.episode_id is not null or t.media_type = 'movie')
            and we.watched_at_precision in ('exact', 'day', 'month')
            and we.watched_at >= make_date(${year}::integer, 1, 1)::timestamp at time zone 'America/Sao_Paulo'
            and we.watched_at < make_date(${year}::integer + 1, 1, 1)::timestamp at time zone 'America/Sao_Paulo'
          group by we.title_id, we.episode_id is null
        ),
        ranked as (
          select
            totals.*,
            row_number() over (
              partition by is_movie
              order by
                case when is_movie then views else minutes end desc,
                case when is_movie then best_rating end desc nulls last,
                views desc,
                last_at desc,
                title_id
            ) as position
          from totals
        )
        select
          r.title_id,
          r.is_movie,
          coalesce(tr.title, t.original_title) as name,
          tr.poster_path,
          r.views,
          r.minutes
        from ranked r
        join public.titles t on t.id = r.title_id
        left join public.title_translations tr
          on tr.title_id = r.title_id and tr.locale = ${CATALOG_LOCALE}
        where r.position <= ${limit}
        order by r.is_movie, r.position
      `);
      return [...rows].map((r) => ({
        titleId: r.title_id,
        isMovie: r.is_movie,
        name: r.name,
        posterPath: r.poster_path,
        views: r.views,
        minutes: Number(r.minutes),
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
