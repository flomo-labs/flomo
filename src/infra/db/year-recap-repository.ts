import { sql } from "drizzle-orm";
import { reactionSchema } from "@/contracts/reaction";
import { CATALOG_LOCALE } from "@/domain/catalog/types";
import type { RecapEvent, YearRecapRepository } from "@/domain/recap/ports";
import type { Tx } from "./client";
import { effectiveGenreIds } from "./effective-genres";

// Resumo do ano (#459), sem função nova no banco: lê pelo RLS do `withUser`,
// sempre filtrando o próprio usuário. Os filtros dos registros são os de
// `app.stats_events` no balde mês (0078).
export function createYearRecapRepository(tx: Tx): YearRecapRepository {
  return {
    async load(year) {
      // Registros do ano em America/Sao_Paulo, de títulos na biblioteca e não
      // ocultos. As outras consultas partem deles.
      const watched = sql`
        watched as (
          select
            we.title_id,
            we.episode_id,
            we.watched_at,
            we.watched_at_precision as precision,
            we.source,
            -- A nota atual do item. A coluna de nota de watch_events só é
            -- preenchida pela importação.
            r.half_stars as rating,
            case
              when we.episode_id is null then coalesce(t.runtime, 0)
              else coalesce(e.runtime, t.runtime, 0)
            end as minutes
          from public.watch_events we
          join public.user_titles ut
            on ut.user_id = we.user_id and ut.title_id = we.title_id and not ut.hidden
          join public.titles t on t.id = we.title_id
          left join public.episodes e on e.id = we.episode_id
          left join public.ratings r
            on r.user_id = we.user_id
            and r.title_id = we.title_id
            and r.episode_id is not distinct from we.episode_id
          where we.user_id = app.current_user_id()
            and (we.source in ('live', 'backfill') or we.source like 'import\\_%')
            and (we.episode_id is not null or t.media_type = 'movie')
            and we.watched_at_precision in ('exact', 'day', 'month')
            and we.watched_at >= make_date(${year}::integer, 1, 1)::timestamp at time zone 'America/Sao_Paulo'
            and we.watched_at < make_date(${year}::integer + 1, 1, 1)::timestamp at time zone 'America/Sao_Paulo'
        )`;

      // Uma consulta por vez: a transação usa uma só conexão.
      const events = await tx.execute<{
        title_id: string;
        episode_id: string | null;
        day: string;
        watched_at: string;
        precision: RecapEvent["precision"];
        live: boolean;
        minutes: number;
        rating: number | null;
      }>(sql`
        with ${watched}
        select
          title_id,
          episode_id,
          (watched_at at time zone 'America/Sao_Paulo')::date::text as day,
          to_char(watched_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as watched_at,
          precision,
          source = 'live' as live,
          minutes::integer as minutes,
          rating
        from watched
      `);

      const titles = await tx.execute<{
        title_id: string;
        is_movie: boolean;
        name: string;
        poster_path: string | null;
        release_date: string | null;
        original_language: string | null;
        public_score: string | null;
        public_votes: number | null;
        finished: boolean;
        genres: { id: string; name: string }[];
      }>(sql`
        with ${watched}
        select
          t.id as title_id,
          t.media_type = 'movie' as is_movie,
          coalesce(tr.title, t.original_title) as name,
          tr.poster_path,
          t.release_date::text as release_date,
          t.original_language,
          t.tmdb_vote_average as public_score,
          t.tmdb_vote_count as public_votes,
          ut.status = 'watched' as finished,
          coalesce(
            (select json_agg(json_build_object('id', g.id, 'name', g.name))
              from public.genres g
              where g.id in ${effectiveGenreIds(sql`t.id`)}),
            '[]'::json
          ) as genres
        from public.titles t
        join public.user_titles ut
          on ut.title_id = t.id and ut.user_id = app.current_user_id()
        left join public.title_translations tr
          on tr.title_id = t.id and tr.locale = ${CATALOG_LOCALE}
        where t.id in (select title_id from watched)
      `);

      // Reações e votos dos itens vistos no ano.
      const reactions = await tx.execute<{
        title_id: string;
        reaction: string;
      }>(sql`
        with ${watched}
        select r.title_id, r.reaction
        from public.item_reactions r
        where r.user_id = app.current_user_id()
          and exists (
            select 1 from watched w
            where w.title_id = r.title_id
              and w.episode_id is not distinct from r.episode_id
          )
      `);

      const votes = await tx.execute<{
        title_id: string;
        person_id: string;
        person_name: string;
        character: string | null;
      }>(sql`
        with ${watched}
        select v.title_id, v.person_id, v.person_name, v.character
        from public.character_votes v
        where v.user_id = app.current_user_id()
          and exists (
            select 1 from watched w
            where w.title_id = v.title_id
              and w.episode_id is not distinct from v.episode_id
          )
        order by v.updated_at desc
      `);

      // Comentários publicados no ano e as curtidas neles, sem a própria. A
      // contagem vem de `app.comment_like_summaries` (0036), porque o RLS só
      // mostra as curtidas do próprio usuário.
      const [social] = await tx.execute<{
        comments: number;
        likes: number;
      }>(sql`
        with mine as (
          select id from public.comments
          where user_id = app.current_user_id()
            and moderation_status = 'published'
            and created_at >= make_date(${year}::integer, 1, 1)::timestamp at time zone 'America/Sao_Paulo'
            and created_at < make_date(${year}::integer + 1, 1, 1)::timestamp at time zone 'America/Sao_Paulo'
        )
        select
          (select count(*) from mine)::integer as comments,
          (select coalesce(sum(s.like_count - s.liked_by_me::integer), 0)
            from app.comment_like_summaries(
              array(select id from mine)
            ) s)::integer as likes
      `);

      return {
        events: [...events].map((r) => ({
          titleId: r.title_id,
          episodeId: r.episode_id,
          day: r.day,
          watchedAt: r.watched_at,
          precision: r.precision,
          live: r.live,
          minutes: r.minutes,
          rating: r.rating,
        })),
        titles: [...titles].map((r) => ({
          titleId: r.title_id,
          isMovie: r.is_movie,
          name: r.name,
          posterPath: r.poster_path,
          releaseDate: r.release_date,
          originalLanguage: r.original_language,
          publicScore: r.public_score === null ? null : Number(r.public_score),
          publicVotes: r.public_votes ?? 0,
          finished: r.finished,
          genres: r.genres,
        })),
        reactions: [...reactions].flatMap((r) => {
          const reaction = reactionSchema.safeParse(r.reaction);
          return reaction.success
            ? [{ titleId: r.title_id, reaction: reaction.data }]
            : [];
        }),
        votes: [...votes].map((r) => ({
          titleId: r.title_id,
          personId: r.person_id,
          personName: r.person_name,
          character: r.character,
        })),
        social: {
          comments: social?.comments ?? 0,
          likesReceived: social?.likes ?? 0,
        },
      };
    },
  };
}
