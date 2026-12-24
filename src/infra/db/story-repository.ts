import { and, desc, eq, isNull } from "drizzle-orm";
import type { WatchedAtPrecision } from "@/domain/library/values";
import type { StoryRepository } from "@/domain/story/ports";
import type { Tx } from "./client";
import {
  episodes,
  profiles,
  ratings,
  seasons,
  titles,
  titleTranslations,
  watchEvents,
} from "./schema";

// Dados da imagem do story (#956). Recebe a transação do `withUser`; o filtro
// por `userId` é explícito porque o RLS de `profiles` deixa ler outros perfis.
export function createStoryRepository(tx: Tx): StoryRepository {
  const translation = (locale: string) =>
    and(
      eq(titleTranslations.titleId, titles.id),
      eq(titleTranslations.locale, locale),
    );

  return {
    async findProfile(userId) {
      const [row] = await tx
        .select({
          handle: profiles.handle,
          displayName: profiles.displayName,
          avatarUrl: profiles.avatarUrl,
        })
        .from(profiles)
        .where(eq(profiles.id, userId));
      return row ?? null;
    },

    async findMovie(titleId, locale) {
      const [row] = await tx
        .select({
          originalTitle: titles.originalTitle,
          translatedTitle: titleTranslations.title,
          posterPath: titleTranslations.posterPath,
          releaseDate: titles.releaseDate,
        })
        .from(titles)
        .leftJoin(titleTranslations, translation(locale))
        .where(and(eq(titles.id, titleId), eq(titles.mediaType, "movie")));
      if (!row) return null;
      return {
        title: row.translatedTitle ?? row.originalTitle,
        posterPath: row.posterPath,
        releaseDate: row.releaseDate,
      };
    },

    async findEpisode(episodeId, locale) {
      const [row] = await tx
        .select({
          originalTitle: titles.originalTitle,
          translatedTitle: titleTranslations.title,
          posterPath: titleTranslations.posterPath,
          seasonNumber: seasons.seasonNumber,
          episodeNumber: episodes.episodeNumber,
          name: episodes.name,
        })
        .from(episodes)
        .innerJoin(seasons, eq(seasons.id, episodes.seasonId))
        .innerJoin(titles, eq(titles.id, seasons.titleId))
        .leftJoin(titleTranslations, translation(locale))
        .where(eq(episodes.id, episodeId));
      if (!row) return null;
      return {
        title: row.translatedTitle ?? row.originalTitle,
        posterPath: row.posterPath,
        seasonNumber: row.seasonNumber,
        episodeNumber: row.episodeNumber,
        name: row.name,
      };
    },

    async findWatch(userId, target) {
      const [event] = await tx
        .select({
          watchedAt: watchEvents.watchedAt,
          precision: watchEvents.watchedAtPrecision,
        })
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
          ),
        )
        .orderBy(desc(watchEvents.createdAt), desc(watchEvents.id))
        .limit(1);
      if (!event) return null;
      const [rating] = await tx
        .select({ halfStars: ratings.halfStars })
        .from(ratings)
        .where(
          and(
            eq(ratings.userId, userId),
            "episodeId" in target
              ? eq(ratings.episodeId, target.episodeId)
              : and(
                  eq(ratings.titleId, target.titleId),
                  isNull(ratings.episodeId),
                ),
          ),
        );
      return {
        watchedAt: event.watchedAt,
        precision: event.precision as WatchedAtPrecision,
        halfStars: rating?.halfStars ?? null,
      };
    },
  };
}
