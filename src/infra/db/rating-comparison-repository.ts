import { and, asc, desc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import type { ComparisonAnswer } from "@/contracts/rating";
import type { ComparisonRepository } from "@/domain/rating/comparison-ports";
import type { Tx } from "./client";
import {
  episodes,
  ratingComparisons,
  ratings,
  seasons,
  titles,
  titleTranslations,
} from "./schema";

export function createRatingComparisonRepository(tx: Tx): ComparisonRepository {
  return {
    async listRated(userId, kind) {
      return tx
        .select({
          titleId: ratings.titleId,
          episodeId: ratings.episodeId,
          halfStars: ratings.halfStars,
        })
        .from(ratings)
        .where(
          and(
            eq(ratings.userId, userId),
            kind === "movie"
              ? isNull(ratings.episodeId)
              : isNotNull(ratings.episodeId),
          ),
        )
        .orderBy(desc(ratings.updatedAt), asc(ratings.id));
    },
    async listSession(userId, sessionId, subject) {
      const rows = await tx
        .select({
          titleId: ratingComparisons.otherTitleId,
          episodeId: ratingComparisons.otherEpisodeId,
          otherHalfStars: ratingComparisons.otherHalfStars,
          answer: ratingComparisons.answer,
        })
        .from(ratingComparisons)
        .where(
          and(
            eq(ratingComparisons.userId, userId),
            eq(ratingComparisons.sessionId, sessionId),
            eq(ratingComparisons.titleId, subject.titleId),
            subject.episodeId
              ? eq(ratingComparisons.episodeId, subject.episodeId)
              : isNull(ratingComparisons.episodeId),
          ),
        )
        .orderBy(asc(ratingComparisons.createdAt), asc(ratingComparisons.id));
      // O CHECK da tabela garante os valores.
      return rows.map((r) => ({ ...r, answer: r.answer as ComparisonAnswer }));
    },
    async record(userId, sessionId, subject, answer) {
      const inserted = await tx
        .insert(ratingComparisons)
        .values({
          userId,
          sessionId,
          titleId: subject.titleId,
          episodeId: subject.episodeId,
          otherTitleId: answer.titleId,
          otherEpisodeId: answer.episodeId,
          otherHalfStars: answer.otherHalfStars,
          answer: answer.answer,
          // `now()` é o mesmo na transação inteira, e a ordem importa.
          createdAt: sql`clock_timestamp()`,
        })
        .onConflictDoNothing()
        .returning({ id: ratingComparisons.id });
      return inserted.length > 0;
    },
    async describe({ titleId, episodeId }) {
      const [title] = await tx
        .select({
          name: sql<string>`coalesce(${titleTranslations.title}, ${titles.originalTitle})`,
          posterPath: titleTranslations.posterPath,
        })
        .from(titles)
        .leftJoin(
          titleTranslations,
          and(
            eq(titleTranslations.titleId, titles.id),
            eq(titleTranslations.locale, "pt-BR"),
          ),
        )
        .where(eq(titles.id, titleId));
      const [episode] = episodeId
        ? await tx
            .select({
              season: seasons.seasonNumber,
              episode: episodes.episodeNumber,
            })
            .from(episodes)
            .innerJoin(seasons, eq(episodes.seasonId, seasons.id))
            .where(eq(episodes.id, episodeId))
        : [];
      return {
        name: title.name,
        posterPath: title.posterPath,
        seasonNumber: episode?.season ?? null,
        episodeNumber: episode?.episode ?? null,
      };
    },
  };
}
