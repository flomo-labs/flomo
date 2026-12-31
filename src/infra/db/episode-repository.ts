import { and, asc, desc, eq, gt, sql } from "drizzle-orm";
import type { MediaType } from "@/domain/catalog/types";
import type {
  EpisodeNeighbor,
  EpisodeRepository,
} from "@/domain/episode/ports";
import type { WatchedAtPrecision } from "@/domain/library/values";
import type { Db, Tx } from "./client";
import { listSeriesRounds, roundOf } from "./library-repository";
import {
  episodes,
  ratings,
  seasons,
  titles,
  titleTranslations,
  watchEvents,
} from "./schema";

// Leitura de um episódio (#560). O catálogo vem do cliente do servidor; o
// estado do usuário, de dentro do `withUser` (RLS). Uma consulta de cada vez,
// sem `Promise.all` na mesma conexão (#527).
export function createEpisodeRepository(tx: Tx | Db): EpisodeRepository {
  return {
    async findDetail(episodeId, locale) {
      const [row] = await tx
        .select({
          id: episodes.id,
          seasonNumber: seasons.seasonNumber,
          episodeNumber: episodes.episodeNumber,
          name: episodes.name,
          overview: episodes.overview,
          airDate: episodes.airDate,
          runtime: episodes.runtime,
          stillPath: episodes.stillPath,
          titleId: titles.id,
          mediaType: titles.mediaType,
          originalTitle: titles.originalTitle,
          translatedTitle: titleTranslations.title,
          posterPath: titleTranslations.posterPath,
        })
        .from(episodes)
        .innerJoin(seasons, eq(seasons.id, episodes.seasonId))
        .innerJoin(titles, eq(titles.id, seasons.titleId))
        .leftJoin(
          titleTranslations,
          and(
            eq(titleTranslations.titleId, titles.id),
            eq(titleTranslations.locale, locale),
          ),
        )
        .where(eq(episodes.id, episodeId));
      if (!row) return null;

      // Vizinhos na mesma "faixa": regulares entre si, especiais entre si.
      const sameKind =
        row.seasonNumber > 0
          ? gt(seasons.seasonNumber, 0)
          : eq(seasons.seasonNumber, 0);
      const position = sql`(${seasons.seasonNumber}, ${episodes.episodeNumber})`;
      const here = sql`(${row.seasonNumber}, ${row.episodeNumber})`;
      const neighborColumns = {
        id: episodes.id,
        seasonNumber: seasons.seasonNumber,
        episodeNumber: episodes.episodeNumber,
        name: episodes.name,
      };
      const [previous] = await tx
        .select(neighborColumns)
        .from(episodes)
        .innerJoin(seasons, eq(seasons.id, episodes.seasonId))
        .where(
          and(
            eq(seasons.titleId, row.titleId),
            sameKind,
            sql`${position} < ${here}`,
          ),
        )
        .orderBy(desc(seasons.seasonNumber), desc(episodes.episodeNumber))
        .limit(1);
      const [next] = await tx
        .select(neighborColumns)
        .from(episodes)
        .innerJoin(seasons, eq(seasons.id, episodes.seasonId))
        .where(
          and(
            eq(seasons.titleId, row.titleId),
            sameKind,
            sql`${position} > ${here}`,
          ),
        )
        .orderBy(asc(seasons.seasonNumber), asc(episodes.episodeNumber))
        .limit(1);

      return {
        id: row.id,
        seasonNumber: row.seasonNumber,
        episodeNumber: row.episodeNumber,
        name: row.name,
        overview: row.overview,
        airDate: row.airDate,
        runtime: row.runtime,
        stillPath: row.stillPath,
        title: {
          id: row.titleId,
          mediaType: row.mediaType as MediaType,
          title: row.translatedTitle ?? row.originalTitle,
          posterPath: row.posterPath,
        },
        previous: (previous as EpisodeNeighbor | undefined) ?? null,
        next: (next as EpisodeNeighbor | undefined) ?? null,
      };
    },

    async getUserState(userId, episodeId) {
      const events = await tx
        .select({
          eventId: watchEvents.id,
          watchedAt: watchEvents.watchedAt,
          precision: watchEvents.watchedAtPrecision,
          source: watchEvents.source,
          createdAt: watchEvents.createdAt,
          titleId: watchEvents.titleId,
        })
        .from(watchEvents)
        .where(
          and(
            eq(watchEvents.userId, userId),
            eq(watchEvents.episodeId, episodeId),
          ),
        )
        .orderBy(desc(watchEvents.createdAt), desc(watchEvents.id));
      const rounds =
        events.length > 0
          ? await listSeriesRounds(tx, userId, events[0].titleId)
          : [];
      const [rating] = await tx
        .select({ halfStars: ratings.halfStars })
        .from(ratings)
        .where(
          and(eq(ratings.userId, userId), eq(ratings.episodeId, episodeId)),
        );
      return {
        watched: events.length > 0,
        records: events.map((e) => ({
          eventId: e.eventId,
          watchedAt: e.watchedAt,
          precision: e.precision as WatchedAtPrecision,
          round: roundOf(rounds, e),
        })),
        rounds,
        halfStars: rating?.halfStars ?? null,
      };
    },
  };
}
