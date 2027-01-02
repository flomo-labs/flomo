import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  gte,
  inArray,
  isNull,
  lt,
  lte,
  ne,
  notLike,
  or,
  sql,
} from "drizzle-orm";
import type { TitleStatus } from "@/domain/catalog/types";
import type {
  FollowingItem,
  LibraryItem,
  LibraryRepository,
  SeriesRound,
  UpcomingItem,
  WatchedItem,
} from "@/domain/library/ports";
import {
  type LibraryStatus,
  PROGRESS_PRECISIONS,
  type WatchedAtPrecision,
} from "@/domain/library/values";
import type { Db, Tx } from "./client";
import {
  episodes,
  seasons,
  seriesRounds,
  titles,
  titleTranslations,
  userEpisodeProgress,
  userTitles,
  watchEvents,
  ratings,
} from "./schema";

// Rodadas de reassistir (#91): a linha de progresso de apelido `alias` conta
// como vista se não há rodada ou se há um registro desde o início de cada uma
// (ou seja, da atual). Importação não conta para rodada.
function countsInRound(alias: string) {
  const p = sql.identifier(alias);
  return sql`not exists (
    select 1 from series_rounds r
    where r.user_id = ${p}.user_id and r.title_id = ${p}.title_id
      and not exists (
        select 1 from watch_events w
        where w.user_id = r.user_id and w.episode_id = ${p}.episode_id
          and w.source not like 'import%' and w.created_at >= r.started_at))`;
}

// Rodadas da série, da mais antiga à atual.
export async function listSeriesRounds(
  tx: Tx | Db,
  userId: string,
  titleId: string,
): Promise<SeriesRound[]> {
  return tx
    .select({
      number: seriesRounds.number,
      startedAt: seriesRounds.startedAt,
    })
    .from(seriesRounds)
    .where(
      and(eq(seriesRounds.userId, userId), eq(seriesRounds.titleId, titleId)),
    )
    .orderBy(asc(seriesRounds.number));
}

// Rodada em que um registro do histórico conta (a mesma regra de
// `countsInRound`, em memória).
export function roundOf(
  rounds: readonly SeriesRound[],
  event: { source: string; createdAt: Date },
): number {
  if (event.source.startsWith("import")) return 1;
  return rounds.findLast((r) => r.startedAt <= event.createdAt)?.number ?? 1;
}

// Progresso do usuário que vale agora, para juntar aos episódios.
function seenNow(userId: string) {
  return and(
    eq(userEpisodeProgress.episodeId, episodes.id),
    eq(userEpisodeProgress.userId, userId),
    countsInRound("user_episode_progress"),
  );
}

// Laterais do próximo episódio de uma série: o mais avançado visto (`lw`) e o
// primeiro regular lançado e não visto depois dele (`nx`, pelos índices de
// temporada e episódio). Esperam `ut` (user_titles) na consulta de fora. A fila
// de Seguintes e a Biblioteca usam a mesma regra.
function nextEpisodeLaterals(today: string) {
  return sql`
    left join lateral (
      select s2.season_number, e2.episode_number
      from user_episode_progress p2
      join episodes e2 on e2.id = p2.episode_id
      join seasons s2 on s2.id = e2.season_id
      where p2.user_id = ut.user_id
        and p2.title_id = ut.title_id
        and s2.season_number > 0
        and ${countsInRound("p2")}
      order by s2.season_number desc, e2.episode_number desc
      limit 1
    ) lw on true
    join lateral (
      select e.id, s.season_number, e.episode_number, e.name, e.air_date, e.runtime
      from seasons s
      join episodes e on e.season_id = s.id
      where s.title_id = ut.title_id
        and s.season_number > 0
        and (e.air_date is null or e.air_date <= ${today}::date)
        and (s.season_number, e.episode_number) > (
          coalesce(lw.season_number, 0),
          coalesce(lw.episode_number, 0))
        and not exists (
          select 1 from user_episode_progress up
          where up.episode_id = e.id and up.user_id = ut.user_id
            and ${countsInRound("up")})
      order by s.season_number, e.episode_number
      limit 1
    ) nx on true`;
}

// Próximo episódio de várias séries de uma vez, para a Biblioteca.
export async function nextEpisodeByTitle(
  tx: Tx,
  userId: string,
  titleIds: string[],
  today: string,
) {
  if (titleIds.length === 0) return new Map<string, LibraryItem["next"]>();
  const rows = (await tx.execute(sql`
    select ut.title_id as "titleId",
      nx.season_number as "seasonNumber",
      nx.episode_number as "episodeNumber"
    from user_titles ut
    ${nextEpisodeLaterals(today)}
    where ut.user_id = ${userId}
      and ${inArray(sql`ut.title_id`, titleIds)}
  `)) as unknown as {
    titleId: string;
    seasonNumber: number;
    episodeNumber: number;
  }[];
  return new Map<string, LibraryItem["next"]>(
    rows.map(({ titleId, ...next }) => [titleId, next]),
  );
}

// Episódios regulares já lançados de cada série e quantos o usuário viu (a
// mesma conta de `getSeriesProgress`, em lote para a lista).
export async function seriesProgressByTitle(
  tx: Tx,
  userId: string,
  titleIds: string[],
  today: string,
) {
  const result = new Map<string, { watched: number; released: number }>();
  if (titleIds.length === 0) return result;
  const released = and(
    inArray(seasons.titleId, titleIds),
    gt(seasons.seasonNumber, 0),
    or(isNull(episodes.airDate), lte(episodes.airDate, today)),
  );
  const totals = await tx
    .select({ titleId: seasons.titleId, n: count() })
    .from(episodes)
    .innerJoin(seasons, eq(seasons.id, episodes.seasonId))
    .where(released)
    .groupBy(seasons.titleId);
  const seen = await tx
    .select({ titleId: seasons.titleId, n: count() })
    .from(episodes)
    .innerJoin(seasons, eq(seasons.id, episodes.seasonId))
    .innerJoin(userEpisodeProgress, seenNow(userId))
    .where(released)
    .groupBy(seasons.titleId);
  for (const t of totals) {
    result.set(t.titleId, { released: t.n, watched: 0 });
  }
  for (const s of seen) {
    const entry = result.get(s.titleId);
    if (entry) entry.watched = s.n;
  }
  return result;
}

// Linha do banco no formato dos cartões da Biblioteca.
export function toLibraryItem(
  r: {
    titleId: string;
    status: string;
    mediaType: string;
    titleStatus: string | null;
    originalTitle: string;
    title: string | null;
    posterPath: string | null;
  },
  progress: Map<string, { watched: number; released: number }>,
  next: Map<string, LibraryItem["next"]>,
): LibraryItem {
  const mediaType = r.mediaType === "movie" ? "movie" : "tv";
  return {
    titleId: r.titleId,
    mediaType,
    status: r.status as LibraryStatus,
    title: r.title ?? r.originalTitle,
    posterPath: r.posterPath,
    progress:
      mediaType === "tv"
        ? (progress.get(r.titleId) ?? { watched: 0, released: 0 })
        : null,
    seriesEnded:
      mediaType === "tv" &&
      (r.titleStatus === "ended" || r.titleStatus === "canceled"),
    next: next.get(r.titleId) ?? null,
  };
}

// Linha crua das consultas de lançamentos; filme vem sem os dados de episódio.
type UpcomingRow = {
  titleId: string;
  mediaType: "tv" | "movie";
  title: string;
  posterPath: string | null;
  date: string;
  episodeId: string | null;
  seasonNumber: number | null;
  episodeNumber: number | null;
  episodeName: string | null;
};

function toUpcomingItem(r: UpcomingRow): UpcomingItem {
  return {
    titleId: r.titleId,
    mediaType: r.mediaType,
    title: r.title,
    posterPath: r.posterPath,
    date: r.date,
    next:
      r.episodeId && r.seasonNumber !== null && r.episodeNumber !== null
        ? {
            episodeId: r.episodeId,
            seasonNumber: r.seasonNumber,
            episodeNumber: r.episodeNumber,
            episodeName: r.episodeName,
          }
        : null,
  };
}

// Recebe a transação do `withUser`, nunca o cliente direto (ADR-003): o RLS
// limita tudo às linhas do próprio usuário.
export function createLibraryRepository(tx: Tx): LibraryRepository {
  return {
    async findEpisode(episodeId) {
      const [row] = await tx
        .select({
          id: episodes.id,
          titleId: seasons.titleId,
          seasonNumber: seasons.seasonNumber,
          episodeNumber: episodes.episodeNumber,
          airDate: episodes.airDate,
        })
        .from(episodes)
        .innerJoin(seasons, eq(seasons.id, episodes.seasonId))
        .where(eq(episodes.id, episodeId));
      return row ?? null;
    },

    async findTitleReleaseDate(titleId) {
      const [row] = await tx
        .select({ releaseDate: titles.releaseDate })
        .from(titles)
        .where(eq(titles.id, titleId));
      return row?.releaseDate ?? null;
    },

    async listSeasonEpisodes(userId, titleId, seasonNumber) {
      const rows = await tx
        .select({
          id: episodes.id,
          airDate: episodes.airDate,
          progressEpisodeId: userEpisodeProgress.episodeId,
        })
        .from(episodes)
        .innerJoin(seasons, eq(seasons.id, episodes.seasonId))
        .leftJoin(userEpisodeProgress, seenNow(userId))
        .where(
          and(
            eq(seasons.titleId, titleId),
            eq(seasons.seasonNumber, seasonNumber),
          ),
        )
        .orderBy(asc(episodes.episodeNumber));
      return rows.map((r) => ({
        id: r.id,
        airDate: r.airDate,
        watched: r.progressEpisodeId !== null,
      }));
    },

    async findTitleMediaType(titleId) {
      const [row] = await tx
        .select({ mediaType: titles.mediaType })
        .from(titles)
        .where(eq(titles.id, titleId));
      if (!row) return null;
      return row.mediaType === "movie" ? "movie" : "tv";
    },

    async listLibrary(userId, { statuses, hidden }, locale, today, options) {
      if (statuses?.length === 0) return [];
      // Última vez que o usuário marcou algo do título (episódio ou filme).
      const lastWatchedAt = sql`(
        select max(${watchEvents.createdAt}) from ${watchEvents}
        where ${watchEvents.userId} = ${userTitles.userId}
          and ${watchEvents.titleId} = ${userTitles.titleId}
      )`;
      const query = tx
        .select({
          titleId: userTitles.titleId,
          status: userTitles.status,
          mediaType: titles.mediaType,
          titleStatus: titles.status,
          originalTitle: titles.originalTitle,
          title: titleTranslations.title,
          posterPath: titleTranslations.posterPath,
        })
        .from(userTitles)
        .innerJoin(titles, eq(titles.id, userTitles.titleId))
        .leftJoin(
          titleTranslations,
          and(
            eq(titleTranslations.titleId, titles.id),
            eq(titleTranslations.locale, locale),
          ),
        )
        .where(
          and(
            eq(userTitles.userId, userId),
            eq(userTitles.hidden, hidden),
            statuses ? inArray(userTitles.status, [...statuses]) : undefined,
            options?.mediaType
              ? eq(titles.mediaType, options.mediaType)
              : undefined,
          ),
        )
        .orderBy(
          sql`${lastWatchedAt} desc nulls last`,
          desc(userTitles.updatedAt),
          desc(userTitles.titleId),
        )
        .$dynamic();
      const rows = await (options?.limit ? query.limit(options.limit) : query);

      const seriesIds = rows
        .filter((r) => r.mediaType === "tv")
        .map((r) => r.titleId);
      const progress = await seriesProgressByTitle(
        tx,
        userId,
        seriesIds,
        today,
      );

      const next = await nextEpisodeByTitle(tx, userId, seriesIds, today);

      return rows.map((r) => toLibraryItem(r, progress, next));
    },

    // Por série, uma vez cada (laterais): a última marcação (`lm`), o
    // episódio mais avançado visto (`lw`) e o próximo episódio não visto e já
    // lançado depois dele (`nx`, pelos índices de temporada e episódio). Antes
    // o "mais avançado visto" era recalculado para cada episódio candidato, e
    // o custo crescia com o quadrado dos episódios da série.
    // O limite vale por tipo (`row_number`), para filmes não tomarem o lugar
    // das séries nem o contrário: o filtro da tela só separa o que veio.
    async listFollowing(userId, locale, today, limitPerType) {
      const rows = (await tx.execute(sql`
        with queue as (
          select
            ut.title_id as "titleId",
            'tv' as "mediaType",
            coalesce(tt.title, t.original_title) as "title",
            tt.poster_path as "posterPath",
            t.backdrop_path as "backdropPath",
            nx.runtime as "runtime",
            nx.id as "episodeId",
            nx.season_number as "seasonNumber",
            nx.episode_number as "episodeNumber",
            nx.name as "episodeName",
            greatest(
              ut.updated_at,
              coalesce(lm.last_marked, '-infinity'::timestamptz),
              coalesce(rr.last_round, '-infinity'::timestamptz),
              nx.air_date::timestamptz) as "sortKey"
          from user_titles ut
          join titles t on t.id = ut.title_id
          left join title_translations tt
            on tt.title_id = t.id and tt.locale = ${locale}
          cross join lateral (
            select max(p.created_at) as last_marked
            from user_episode_progress p
            where p.user_id = ut.user_id and p.title_id = ut.title_id
          ) lm
          cross join lateral (
            select greatest(max(r.started_at), max(w.created_at)) as last_round
            from series_rounds r
            left join watch_events w
              on w.user_id = r.user_id and w.title_id = r.title_id
              and w.source not like 'import%' and w.created_at >= r.started_at
            where r.user_id = ut.user_id and r.title_id = ut.title_id
          ) rr
          ${nextEpisodeLaterals(today)}
          where ut.user_id = ${userId}
            and ut.status in ('watching', 'watchlist')
            and not ut.hidden
            and t.media_type = 'tv'
          union all
          select
            ut.title_id, 'movie', coalesce(tt.title, t.original_title),
            tt.poster_path, t.backdrop_path, t.runtime, null::uuid, null::int, null::int, null::text,
            ut.updated_at
          from user_titles ut
          join titles t on t.id = ut.title_id
          left join title_translations tt
            on tt.title_id = t.id and tt.locale = ${locale}
          where ut.user_id = ${userId}
            and ut.status = 'watchlist'
            and not ut.hidden
            and t.media_type = 'movie'
        )
        select ranked.*, sp.released as "seasonReleased",
          sp.watched as "seasonWatched"
        from (
          select *, row_number() over (
            partition by "mediaType"
            order by "sortKey" desc, "titleId"
          ) as "position"
          from queue
        ) ranked
        left join lateral (
          select count(*)::int as released,
            count(*) filter (where exists (
              select 1 from user_episode_progress up
              where up.episode_id = e.id and up.user_id = ${userId}
                and ${countsInRound("up")}))::int as watched
          from seasons s
          join episodes e on e.season_id = s.id
          where s.title_id = ranked."titleId"
            and s.season_number = ranked."seasonNumber"
            and (e.air_date is null or e.air_date <= ${today}::date)
        ) sp on ranked."seasonNumber" is not null
        where "position" <= ${limitPerType}
        order by "sortKey" desc, "titleId"
      `)) as unknown as {
        titleId: string;
        mediaType: "tv" | "movie";
        title: string;
        posterPath: string | null;
        backdropPath: string | null;
        runtime: number | null;
        episodeId: string | null;
        seasonNumber: number | null;
        episodeNumber: number | null;
        episodeName: string | null;
        seasonReleased: number | null;
        seasonWatched: number | null;
      }[];
      return rows.map((r): FollowingItem => ({
        titleId: r.titleId,
        mediaType: r.mediaType,
        title: r.title,
        posterPath: r.posterPath,
        backdropPath: r.backdropPath,
        runtime: r.runtime,
        next:
          r.episodeId && r.seasonNumber !== null && r.episodeNumber !== null
            ? {
                episodeId: r.episodeId,
                seasonNumber: r.seasonNumber,
                episodeNumber: r.episodeNumber,
                episodeName: r.episodeName,
              }
            : null,
        seasonProgress:
          r.seasonReleased !== null && r.seasonWatched !== null
            ? { watched: r.seasonWatched, released: r.seasonReleased }
            : null,
      }));
    },

    // Por série, o próximo episódio regular depois do mais avançado visto
    // (`lw`) com data de exibição de hoje em diante (`nx`); filme em Quero ver
    // com lançamento de hoje em diante. Paginado por cursor (data, id).
    async listUpcoming(userId, locale, today, { limit, after }) {
      const rows = (await tx.execute(sql`
        select * from (
          select
            ut.title_id as "titleId",
            'tv' as "mediaType",
            coalesce(tt.title, t.original_title) as "title",
            tt.poster_path as "posterPath",
            nx.air_date::text as "date",
            nx.id as "episodeId",
            nx.season_number as "seasonNumber",
            nx.episode_number as "episodeNumber",
            nx.name as "episodeName"
          from user_titles ut
          join titles t on t.id = ut.title_id
          left join title_translations tt
            on tt.title_id = t.id and tt.locale = ${locale}
          left join lateral (
            select s2.season_number, e2.episode_number
            from user_episode_progress p2
            join episodes e2 on e2.id = p2.episode_id
            join seasons s2 on s2.id = e2.season_id
            where p2.user_id = ut.user_id
              and p2.title_id = ut.title_id
              and s2.season_number > 0
            order by s2.season_number desc, e2.episode_number desc
            limit 1
          ) lw on true
          join lateral (
            select e.id, s.season_number, e.episode_number, e.name, e.air_date
            from seasons s
            join episodes e on e.season_id = s.id
            where s.title_id = ut.title_id
              and s.season_number > 0
              and e.air_date >= ${today}::date
              and (s.season_number, e.episode_number) > (
                coalesce(lw.season_number, 0),
                coalesce(lw.episode_number, 0))
            order by s.season_number, e.episode_number
            limit 1
          ) nx on true
          where ut.user_id = ${userId}
            and ut.status in ('watching', 'watchlist')
            and not ut.hidden
            and t.media_type = 'tv'
          union all
          select
            ut.title_id, 'movie', coalesce(tt.title, t.original_title),
            tt.poster_path, t.release_date::text, null::uuid, null::int,
            null::int, null::text
          from user_titles ut
          join titles t on t.id = ut.title_id
          left join title_translations tt
            on tt.title_id = t.id and tt.locale = ${locale}
          where ut.user_id = ${userId}
            and ut.status = 'watchlist'
            and not ut.hidden
            and t.media_type = 'movie'
            and t.release_date >= ${today}::date
        ) upcoming
        ${
          after
            ? sql`where ("date"::date, "titleId") > (${after.date}::date, ${after.titleId}::uuid)`
            : sql``
        }
        order by "date"::date, "titleId"
        limit ${limit}
      `)) as unknown as UpcomingRow[];
      return rows.map(toUpcomingItem);
    },

    // Todos os episódios ainda não vistos do intervalo, não só o próximo de
    // cada série, e os filmes em Quero ver lançados nele.
    async listUpcomingRange(userId, locale, { from, to }) {
      const rows = (await tx.execute(sql`
        select * from (
          select
            ut.title_id as "titleId",
            'tv' as "mediaType",
            coalesce(tt.title, t.original_title) as "title",
            tt.poster_path as "posterPath",
            e.air_date::text as "date",
            e.id as "episodeId",
            s.season_number as "seasonNumber",
            e.episode_number as "episodeNumber",
            e.name as "episodeName"
          from user_titles ut
          join titles t on t.id = ut.title_id
          left join title_translations tt
            on tt.title_id = t.id and tt.locale = ${locale}
          join seasons s on s.title_id = ut.title_id and s.season_number > 0
          join episodes e
            on e.season_id = s.id
            and e.air_date between ${from}::date and ${to}::date
          where ut.user_id = ${userId}
            and ut.status in ('watching', 'watchlist')
            and not ut.hidden
            and t.media_type = 'tv'
            and not exists (
              select 1 from user_episode_progress p
              where p.user_id = ut.user_id and p.episode_id = e.id
                and ${countsInRound("p")}
            )
          union all
          select
            ut.title_id, 'movie', coalesce(tt.title, t.original_title),
            tt.poster_path, t.release_date::text, null::uuid, null::int,
            null::int, null::text
          from user_titles ut
          join titles t on t.id = ut.title_id
          left join title_translations tt
            on tt.title_id = t.id and tt.locale = ${locale}
          where ut.user_id = ${userId}
            and ut.status = 'watchlist'
            and not ut.hidden
            and t.media_type = 'movie'
            and t.release_date between ${from}::date and ${to}::date
        ) releases
        order by "date"::date, "titleId", "seasonNumber", "episodeNumber"
      `)) as unknown as UpcomingRow[];
      return rows.map(toUpcomingItem);
    },

    async getTitleState(userId, titleId) {
      const [row] = await tx
        .select({ status: userTitles.status, hidden: userTitles.hidden })
        .from(userTitles)
        .where(
          and(eq(userTitles.userId, userId), eq(userTitles.titleId, titleId)),
        );
      // Do mais recente para o mais antigo: o primeiro de cada item é o atual.
      const events = await tx
        .select({
          id: watchEvents.id,
          episodeId: watchEvents.episodeId,
          watchedAt: watchEvents.watchedAt,
          precision: watchEvents.watchedAtPrecision,
          source: watchEvents.source,
          createdAt: watchEvents.createdAt,
        })
        .from(watchEvents)
        .where(
          and(eq(watchEvents.userId, userId), eq(watchEvents.titleId, titleId)),
        )
        .orderBy(desc(watchEvents.createdAt), desc(watchEvents.id));
      const rounds = await listSeriesRounds(tx, userId, titleId);
      const items = new Map<string | null, WatchedItem>();
      for (const e of events) {
        const record = {
          eventId: e.id,
          watchedAt: e.watchedAt,
          precision: e.precision as WatchedAtPrecision,
          round: roundOf(rounds, e),
        };
        const item = items.get(e.episodeId);
        if (item) item.records.push(record);
        else
          items.set(e.episodeId, {
            ...record,
            episodeId: e.episodeId,
            records: [record],
          });
      }
      return {
        status: (row?.status as LibraryStatus | undefined) ?? null,
        hidden: row?.hidden ?? false,
        watched: [...items.values()],
        rounds,
      };
    },

    async upsertTitleStatus(userId, titleId, status, replaceable) {
      // Só muda o status quando o atual está em `replaceable`; sem mudança,
      // não regrava (nem mexe no updated_at). Mesmo assim o Postgres trava a
      // linha em conflito até o fim da transação.
      await tx
        .insert(userTitles)
        .values({ userId, titleId, status })
        .onConflictDoUpdate({
          target: [userTitles.userId, userTitles.titleId],
          set: { status: sql`excluded.status` },
          setWhere: inArray(userTitles.status, [...replaceable]),
        });
    },

    async addTitleIfAbsent(userId, titleId, status) {
      const rows = await tx
        .insert(userTitles)
        .values({ userId, titleId, status })
        .onConflictDoNothing()
        .returning({ titleId: userTitles.titleId });
      return rows.length > 0;
    },

    async setTitleStatus(userId, titleId, status) {
      await tx
        .insert(userTitles)
        .values({ userId, titleId, status })
        .onConflictDoUpdate({
          target: [userTitles.userId, userTitles.titleId],
          set: { status },
          // Sem mudança, não regrava (nem mexe no updated_at).
          setWhere: sql`${userTitles.status} <> ${status}`,
        });
    },

    async setTitleHidden(userId, titleId, hidden) {
      const rows = await tx
        .update(userTitles)
        .set({ hidden })
        // Só grava se mudou (nem mexe no updated_at).
        .where(
          and(
            eq(userTitles.userId, userId),
            eq(userTitles.titleId, titleId),
            ne(userTitles.hidden, hidden),
          ),
        )
        .returning({ titleId: userTitles.titleId });
      if (rows.length > 0) return true;
      const [exists] = await tx
        .select({ titleId: userTitles.titleId })
        .from(userTitles)
        .where(
          and(eq(userTitles.userId, userId), eq(userTitles.titleId, titleId)),
        );
      return Boolean(exists);
    },

    async findTitleStatusesInLibrary(userId, titleIds) {
      if (titleIds.length === 0) return [];
      const rows = await tx
        .select({
          titleId: userTitles.titleId,
          status: userTitles.status,
          hidden: userTitles.hidden,
        })
        .from(userTitles)
        .where(
          and(
            eq(userTitles.userId, userId),
            inArray(userTitles.titleId, [...titleIds]),
          ),
        );
      return rows.map((r) => ({
        titleId: r.titleId,
        status: r.status as LibraryStatus,
        hidden: r.hidden,
      }));
    },

    async findSeenTitleIds(userId, titleIds, options) {
      if (titleIds.length === 0) return [];
      const ids = [...titleIds];
      const rows = await tx
        .select({ titleId: userTitles.titleId })
        .from(userTitles)
        .where(
          and(
            eq(userTitles.userId, userId),
            options?.includeLibrary
              ? undefined
              : eq(userTitles.status, "watched"),
            inArray(userTitles.titleId, ids),
          ),
        )
        .union(
          tx
            .select({ titleId: userEpisodeProgress.titleId })
            .from(userEpisodeProgress)
            .where(
              and(
                eq(userEpisodeProgress.userId, userId),
                inArray(userEpisodeProgress.titleId, ids),
              ),
            ),
        )
        .union(
          tx
            .select({ titleId: watchEvents.titleId })
            .from(watchEvents)
            .where(
              and(
                eq(watchEvents.userId, userId),
                inArray(watchEvents.titleId, ids),
              ),
            ),
        );
      return rows.map((r) => r.titleId);
    },

    async findRecommendationSeeds(userId, limit, mediaType) {
      // Vale a nota do título e, sem ela (séries), a média dos episódios:
      // abaixo de 3 estrelas (6 meias), não serve de ponto de partida.
      const rows = await tx
        .select({ titleId: watchEvents.titleId })
        .from(watchEvents)
        .innerJoin(titles, eq(titles.id, watchEvents.titleId))
        .where(
          and(
            eq(watchEvents.userId, userId),
            mediaType ? eq(titles.mediaType, mediaType) : undefined,
            sql`not exists (
              select 1 from ${userTitles} ut
              where ut.user_id = ${userId} and ut.title_id = ${watchEvents.titleId}
                and (ut.hidden or ut.status = 'dropped'))`,
            sql`coalesce(
              (select r.half_stars from ${ratings} r
                where r.user_id = ${userId} and r.title_id = ${watchEvents.titleId}
                  and r.episode_id is null),
              (select avg(r.half_stars) from ${ratings} r
                where r.user_id = ${userId} and r.title_id = ${watchEvents.titleId}
                  and r.episode_id is not null),
              6) >= 6`,
          ),
        )
        .groupBy(watchEvents.titleId)
        .orderBy(sql`max(${watchEvents.watchedAt}) desc nulls last`)
        .limit(limit);
      return rows.map((r) => r.titleId);
    },

    async removeTitle(userId, titleId) {
      await tx
        .delete(userTitles)
        .where(
          and(eq(userTitles.userId, userId), eq(userTitles.titleId, titleId)),
        );
    },

    async listUnwatchedReleased(userId, titleId, today) {
      return tx
        .select({
          seasonNumber: seasons.seasonNumber,
          episodeNumber: episodes.episodeNumber,
        })
        .from(episodes)
        .innerJoin(seasons, eq(seasons.id, episodes.seasonId))
        .leftJoin(userEpisodeProgress, seenNow(userId))
        .where(
          and(
            eq(seasons.titleId, titleId),
            gt(seasons.seasonNumber, 0),
            or(isNull(episodes.airDate), lte(episodes.airDate, today)),
            isNull(userEpisodeProgress.episodeId),
          ),
        );
    },

    async listPreviousUnwatched(userId, episode, today) {
      const rows = await tx
        .select({ id: episodes.id, airDate: episodes.airDate })
        .from(episodes)
        .innerJoin(seasons, eq(seasons.id, episodes.seasonId))
        .leftJoin(userEpisodeProgress, seenNow(userId))
        .where(
          and(
            eq(seasons.titleId, episode.titleId),
            // Especiais (temporada 0) ficam de fora.
            gt(seasons.seasonNumber, 0),
            or(
              lt(seasons.seasonNumber, episode.seasonNumber),
              and(
                eq(seasons.seasonNumber, episode.seasonNumber),
                lt(episodes.episodeNumber, episode.episodeNumber),
              ),
            ),
            // Já lançados. Sem data no catálogo conta como lançado: vem antes
            // de um episódio que o usuário acabou de ver.
            or(isNull(episodes.airDate), lte(episodes.airDate, today)),
            isNull(userEpisodeProgress.episodeId),
          ),
        )
        .orderBy(asc(seasons.seasonNumber), asc(episodes.episodeNumber));
      return rows;
    },

    async insertProgress(userId, titleId, rows) {
      if (rows.length === 0) return [];
      const inserted = await tx
        .insert(userEpisodeProgress)
        // `title_id` é refeito pelo trigger a partir do episódio.
        .values(rows.map((r) => ({ userId, titleId, ...r })))
        .onConflictDoNothing()
        .returning({ episodeId: userEpisodeProgress.episodeId });
      const ids = inserted.map((r) => r.episodeId);
      const known = rows.filter((r) => !ids.includes(r.episodeId));
      if (known.length === 0) return ids;
      // Vistos só em rodadas anteriores: o progresso já existe, mas a rodada
      // atual ganha o registro.
      const again = await tx
        .select({ episodeId: userEpisodeProgress.episodeId })
        .from(userEpisodeProgress)
        .where(
          and(
            eq(userEpisodeProgress.userId, userId),
            inArray(
              userEpisodeProgress.episodeId,
              known.map((r) => r.episodeId),
            ),
            sql`not (${countsInRound("user_episode_progress")})`,
          ),
        );
      for (const { episodeId } of again) {
        const watchedAt = known.find(
          (r) => r.episodeId === episodeId,
        )?.watchedAt;
        if (!watchedAt) continue;
        await tx
          .update(userEpisodeProgress)
          .set({
            watchedAt: sql`greatest(${userEpisodeProgress.watchedAt}, ${watchedAt.toISOString()}::timestamptz)`,
          })
          .where(
            and(
              eq(userEpisodeProgress.userId, userId),
              eq(userEpisodeProgress.episodeId, episodeId),
            ),
          );
      }
      return [...ids, ...again.map((r) => r.episodeId)];
    },

    async findCurrentRound(userId, titleId) {
      const [row] = await tx
        .select({
          number: seriesRounds.number,
          startedAt: seriesRounds.startedAt,
        })
        .from(seriesRounds)
        .where(
          and(
            eq(seriesRounds.userId, userId),
            eq(seriesRounds.titleId, titleId),
          ),
        )
        .orderBy(desc(seriesRounds.number))
        .limit(1);
      return row ?? null;
    },

    async insertRound(userId, titleId, number) {
      await tx
        .insert(seriesRounds)
        // Relógio real, como os registros: `now()` é o início da transação.
        .values({
          userId,
          titleId,
          number,
          startedAt: sql`clock_timestamp()`,
        })
        .onConflictDoNothing();
    },

    async deleteRound(userId, titleId, number) {
      await tx
        .delete(seriesRounds)
        .where(
          and(
            eq(seriesRounds.userId, userId),
            eq(seriesRounds.titleId, titleId),
            eq(seriesRounds.number, number),
          ),
        );
    },

    async hasRoundRecords(userId, titleId) {
      const rows = await tx
        .select({ id: watchEvents.id })
        .from(watchEvents)
        .innerJoin(
          seriesRounds,
          and(
            eq(seriesRounds.userId, watchEvents.userId),
            eq(seriesRounds.titleId, watchEvents.titleId),
            gte(watchEvents.createdAt, seriesRounds.startedAt),
          ),
        )
        .where(
          and(
            eq(watchEvents.userId, userId),
            eq(watchEvents.titleId, titleId),
            notLike(watchEvents.source, "import%"),
            eq(
              seriesRounds.number,
              sql`(select max(number) from series_rounds r where r.user_id = ${userId} and r.title_id = ${titleId})`,
            ),
          ),
        )
        .limit(1);
      return rows.length > 0;
    },

    async insertEvents(userId, events) {
      if (events.length === 0) return;
      await tx.insert(watchEvents).values(
        events.map((e) => ({
          userId,
          titleId: e.titleId,
          episodeId: e.episodeId,
          watchedAt: e.watchedAt,
          watchedAtPrecision: e.precision,
          source: e.source,
          // `now()` é o início da transação; o relógio real mantém a ordem
          // dos registros gravados na mesma.
          createdAt: sql`clock_timestamp()`,
        })),
      );
    },

    async hasMovieEvent(userId, titleId) {
      const rows = await tx
        .select({ id: watchEvents.id })
        .from(watchEvents)
        .where(
          and(
            eq(watchEvents.userId, userId),
            eq(watchEvents.titleId, titleId),
            isNull(watchEvents.episodeId),
          ),
        )
        .limit(1);
      return rows.length > 0;
    },

    async getSeriesProgress(userId, titleId, today) {
      const [title] = await tx
        .select({ status: titles.status })
        .from(titles)
        .where(eq(titles.id, titleId));
      const released = and(
        eq(seasons.titleId, titleId),
        gt(seasons.seasonNumber, 0),
        or(isNull(episodes.airDate), lte(episodes.airDate, today)),
      );
      const [total] = await tx
        .select({ n: count() })
        .from(episodes)
        .innerJoin(seasons, eq(seasons.id, episodes.seasonId))
        .where(released);
      const [seen] = await tx
        .select({ n: count() })
        .from(episodes)
        .innerJoin(seasons, eq(seasons.id, episodes.seasonId))
        .innerJoin(userEpisodeProgress, seenNow(userId))
        .where(released);
      return {
        catalogStatus: (title?.status ?? "unknown") as TitleStatus,
        released: total?.n ?? 0,
        watched: seen?.n ?? 0,
      };
    },

    async hasEpisodeProgress(userId, episodeId) {
      const rows = await tx
        .select({ id: userEpisodeProgress.episodeId })
        .from(userEpisodeProgress)
        .where(
          and(
            eq(userEpisodeProgress.userId, userId),
            eq(userEpisodeProgress.episodeId, episodeId),
          ),
        )
        .limit(1);
      return rows.length > 0;
    },

    async findLatestEventId(userId, target) {
      const [row] = await tx
        .select({ id: watchEvents.id })
        .from(watchEvents)
        .where(
          and(
            eq(watchEvents.userId, userId),
            "episodeId" in target
              ? eq(watchEvents.episodeId, target.episodeId)
              : and(
                  eq(watchEvents.titleId, target.titleId),
                  isNull(watchEvents.episodeId),
                ),
            // Numa rodada, desmarcar só tira registro dela.
            "episodeId" in target
              ? sql`not exists (
                  select 1 from series_rounds r
                  where r.user_id = ${watchEvents.userId}
                    and r.title_id = ${watchEvents.titleId}
                    and (${watchEvents.source} like 'import%'
                      or ${watchEvents.createdAt} < r.started_at))`
              : undefined,
          ),
        )
        .orderBy(desc(watchEvents.createdAt), desc(watchEvents.id))
        .limit(1);
      return row?.id;
    },

    async deleteEvent(userId, eventId) {
      const [row] = await tx
        .delete(watchEvents)
        .where(and(eq(watchEvents.userId, userId), eq(watchEvents.id, eventId)))
        .returning({
          episodeId: watchEvents.episodeId,
          titleId: watchEvents.titleId,
        });
      return row;
    },

    async countEpisodeEvents(userId, episodeId) {
      const [row] = await tx
        .select({ n: count() })
        .from(watchEvents)
        .where(
          and(
            eq(watchEvents.userId, userId),
            eq(watchEvents.episodeId, episodeId),
          ),
        );
      return row?.n ?? 0;
    },

    async deleteEpisodeProgress(userId, episodeId) {
      await tx
        .delete(userEpisodeProgress)
        .where(
          and(
            eq(userEpisodeProgress.userId, userId),
            eq(userEpisodeProgress.episodeId, episodeId),
          ),
        );
    },

    async findEventCatalogDate(userId, eventId) {
      const [row] = await tx
        .select({
          episodeAirDate: episodes.airDate,
          releaseDate: titles.releaseDate,
        })
        .from(watchEvents)
        .innerJoin(titles, eq(titles.id, watchEvents.titleId))
        .leftJoin(episodes, eq(episodes.id, watchEvents.episodeId))
        .where(
          and(eq(watchEvents.userId, userId), eq(watchEvents.id, eventId)),
        );
      if (!row) return undefined;
      return { catalogDate: row.episodeAirDate ?? row.releaseDate ?? null };
    },

    async updateEventDate(userId, eventId, watchedAt, precision, source) {
      const [row] = await tx
        .update(watchEvents)
        .set({
          watchedAt,
          watchedAtPrecision: precision,
          // Registros importados guardam a origem do import.
          source: sql`case when ${watchEvents.source} in ('live', 'backfill') then ${source} else ${watchEvents.source} end`,
        })
        .where(and(eq(watchEvents.userId, userId), eq(watchEvents.id, eventId)))
        .returning({ episodeId: watchEvents.episodeId });
      return row;
    },

    async refreshProgressDate(userId, episodeId) {
      const latest = tx
        .select({ watchedAt: watchEvents.watchedAt })
        .from(watchEvents)
        .where(
          and(
            eq(watchEvents.userId, userId),
            eq(watchEvents.episodeId, episodeId),
            inArray(watchEvents.watchedAtPrecision, [...PROGRESS_PRECISIONS]),
          ),
        )
        .orderBy(desc(watchEvents.watchedAt))
        .limit(1);
      await tx
        .update(userEpisodeProgress)
        .set({ watchedAt: sql`(${latest})` })
        .where(
          and(
            eq(userEpisodeProgress.userId, userId),
            eq(userEpisodeProgress.episodeId, episodeId),
          ),
        );
    },
  };
}
