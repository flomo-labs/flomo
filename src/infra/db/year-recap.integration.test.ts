import { afterAll, describe, expect, it } from "vitest";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";
import {
  characterVotes,
  commentLikes,
  comments,
  episodes,
  genres,
  itemReactions,
  ratings,
  seasons,
  titleGenres,
  titles,
  userTitles,
  watchEvents,
} from "./schema";
import type { Tx } from "./client";
import { todayInSaoPaulo } from "@/domain/stats/window";
import { createYearRecapRepository } from "./year-recap-repository";

// Leitura do Resumo do ano (#459), só do próprio usuário e sob RLS.
afterAll(closeTestDb);

async function seed(tx: Tx, userId: string) {
  const [series, movie, hidden] = await tx
    .insert(titles)
    .values([
      { mediaType: "tv", originalTitle: "Série", runtime: 40 },
      { mediaType: "movie", originalTitle: "Filme", runtime: 100 },
      { mediaType: "movie", originalTitle: "Oculto", runtime: 90 },
    ])
    .returning({ id: titles.id });
  const [genre] = await tx
    .insert(genres)
    .values({ name: "Gênero de teste do resumo" })
    .returning({ id: genres.id });
  await tx
    .insert(titleGenres)
    .values({ titleId: series.id, genreId: genre.id });
  const [season] = await tx
    .insert(seasons)
    .values({ titleId: series.id, seasonNumber: 1 })
    .returning({ id: seasons.id });
  const [ep] = await tx
    .insert(episodes)
    .values({ seasonId: season.id, episodeNumber: 1, runtime: 50 })
    .returning({ id: episodes.id });
  await asUser(tx, userId, async (utx) => {
    await utx.insert(userTitles).values([
      { userId, titleId: series.id, status: "watched" },
      { userId, titleId: movie.id, status: "watched" },
      { userId, titleId: hidden.id, status: "watched", hidden: true },
    ]);
    const ev = (
      titleId: string,
      episodeId: string | null,
      watchedAt: string,
    ) => ({
      userId,
      titleId,
      episodeId,
      watchedAt: new Date(watchedAt),
      watchedAtPrecision: "exact" as const,
      source: "live" as const,
    });
    await utx.insert(watchEvents).values([
      ev(series.id, ep.id, "2026-03-10T01:30:00Z"),
      // 23:30 de 31/12/2025 em São Paulo: fica fora de 2026.
      ev(movie.id, null, "2026-01-01T02:30:00Z"),
      ev(hidden.id, null, "2026-05-01T12:00:00Z"),
    ]);
    await utx
      .insert(ratings)
      .values({ userId, titleId: series.id, episodeId: ep.id, halfStars: 9 });
    await utx.insert(itemReactions).values([
      { userId, titleId: series.id, episodeId: ep.id, reaction: "chocado" },
      // Filme fora do ano: a reação não entra.
      { userId, titleId: movie.id, reaction: "amei" },
    ]);
    await utx.insert(characterVotes).values({
      userId,
      titleId: series.id,
      episodeId: ep.id,
      personId: "1",
      personName: "Pessoa",
      character: "Nina",
    });
  });
  return { seriesId: series.id, episodeId: ep.id };
}

describe("resumo do ano", () => {
  it("lê registros, títulos, reações e votos do ano", () =>
    inRollback(async (tx) => {
      const user = await createUser(tx);
      const c = await seed(tx, user);
      const data = await asUser(tx, user, (utx) =>
        createYearRecapRepository(utx).load(2026),
      );
      expect(data.events).toEqual([
        {
          titleId: c.seriesId,
          episodeId: c.episodeId,
          day: "2026-03-09",
          watchedAt: "2026-03-10T01:30:00.000000Z",
          precision: "exact",
          live: true,
          minutes: 50,
          rating: 9,
        },
      ]);
      expect(data.titles).toMatchObject([
        {
          titleId: c.seriesId,
          isMovie: false,
          name: "Série",
          finished: true,
          genres: [{ name: "Gênero de teste do resumo" }],
        },
      ]);
      expect(data.reactions).toEqual([
        { titleId: c.seriesId, reaction: "chocado" },
      ]);
      expect(data.votes).toMatchObject([{ character: "Nina" }]);
    }));

  it("conta comentários do ano e curtidas de outras pessoas", () =>
    inRollback(async (tx) => {
      const user = await createUser(tx);
      const other = await createUser(tx);
      const c = await seed(tx, user);
      const [comment] = await asUser(tx, user, (utx) =>
        utx
          .insert(comments)
          .values({ userId: user, titleId: c.seriesId, body: "Que final" })
          .returning({ id: comments.id }),
      );
      for (const liker of [user, other]) {
        await asUser(tx, liker, (utx) =>
          utx
            .insert(commentLikes)
            .values({ commentId: comment.id, userId: liker }),
        );
      }
      const year = Number(todayInSaoPaulo(new Date()).slice(0, 4));
      const data = await asUser(tx, user, (utx) =>
        createYearRecapRepository(utx).load(year),
      );
      expect(data.social).toEqual({ comments: 1, likesReceived: 1 });
    }));

  it("não lê nada de outra pessoa", () =>
    inRollback(async (tx) => {
      const user = await createUser(tx);
      const other = await createUser(tx);
      await seed(tx, user);
      const data = await asUser(tx, other, (utx) =>
        createYearRecapRepository(utx).load(2026),
      );
      expect(data).toEqual({
        events: [],
        titles: [],
        reactions: [],
        votes: [],
        social: { comments: 0, likesReceived: 0 },
      });
    }));
});
