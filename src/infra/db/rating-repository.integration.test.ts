import { afterAll, describe, expect, it } from "vitest";
import {
  markEpisodeWatched,
  markMovieWatched,
  rewatchEpisode,
  rewatchMovie,
  unmarkEpisodeWatched,
  unmarkMovieWatched,
} from "@/domain/library/mark-watched";
import {
  deleteRating,
  getMyRatings,
  getTitleRatingSummary,
  setRating,
} from "@/domain/rating/rate";
import type { Tx } from "./client";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";
import { createLibraryRepository } from "./library-repository";
import { createRatingRepository } from "./rating-repository";
import { episodes, seasons, titles } from "./schema";

// Casos de uso de nota contra o banco de teste, pelo mesmo caminho da borda:
// repositórios dentro do `withUser`, sob RLS.
afterAll(closeTestDb);

const NOW = new Date("2026-10-18T15:00:00Z");

// Série com duas temporadas (duas e um episódios) e um filme.
async function createCatalog(tx: Tx) {
  const [series] = await tx
    .insert(titles)
    .values({ mediaType: "tv", originalTitle: "Série" })
    .returning({ id: titles.id });
  const [movie] = await tx
    .insert(titles)
    .values({ mediaType: "movie", originalTitle: "Filme" })
    .returning({ id: titles.id });
  const ep: Record<string, string> = {};
  for (const [season, count] of [
    [1, 2],
    [2, 1],
  ]) {
    const [s] = await tx
      .insert(seasons)
      .values({ titleId: series.id, seasonNumber: season })
      .returning({ id: seasons.id });
    for (let n = 1; n <= count; n++) {
      const [e] = await tx
        .insert(episodes)
        .values({ seasonId: s.id, episodeNumber: n, airDate: "2020-01-01" })
        .returning({ id: episodes.id });
      ep[`S${season}E${n}`] = e.id;
    }
  }
  return { seriesId: series.id, movieId: movie.id, ep };
}

function run<T>(
  tx: Tx,
  userId: string,
  fn: (
    deps: {
      library: ReturnType<typeof createLibraryRepository>;
      ratings: ReturnType<typeof createRatingRepository>;
      now: () => Date;
    },
    user: { id: string },
  ) => Promise<T>,
) {
  return asUser(tx, userId, (utx) =>
    fn(
      {
        library: createLibraryRepository(utx),
        ratings: createRatingRepository(utx),
        now: () => NOW,
      },
      { id: userId },
    ),
  );
}

describe("notas no banco", () => {
  it("dá, troca e apaga a nota do filme assistido", () =>
    inRollback(async (tx) => {
      const user = await createUser(tx);
      const c = await createCatalog(tx);

      const early = await run(tx, user, (d, u) =>
        setRating(d, u, { titleId: c.movieId, halfStars: 7 }),
      );
      expect(early).toMatchObject({ error: { code: "NOT_WATCHED" } });

      await run(tx, user, (d, u) =>
        markMovieWatched(d, u, { titleId: c.movieId }),
      );
      for (const halfStars of [7, 9]) {
        const result = await run(tx, user, (d, u) =>
          setRating(d, u, { titleId: c.movieId, halfStars }),
        );
        expect(result.ok).toBe(true);
      }
      const mine = await run(tx, user, (d, u) =>
        getMyRatings(d, u, { titleId: c.movieId }),
      );
      expect(mine).toEqual({
        ok: true,
        value: [{ episodeId: null, halfStars: 9 }],
      });

      await run(tx, user, (d, u) => deleteRating(d, u, { titleId: c.movieId }));
      const after = await run(tx, user, (d, u) =>
        getMyRatings(d, u, { titleId: c.movieId }),
      );
      expect(after).toEqual({ ok: true, value: [] });
    }));

  it("nota de episódio exige o episódio visto e some ao desmarcar", () =>
    inRollback(async (tx) => {
      const [user, other] = [await createUser(tx), await createUser(tx)];
      const c = await createCatalog(tx);
      const { S1E1: e1, S1E2: e2 } = c.ep;

      const early = await run(tx, user, (d, u) =>
        setRating(d, u, { episodeId: e1, halfStars: 8 }),
      );
      expect(early).toMatchObject({ error: { code: "NOT_WATCHED" } });

      for (const [who, episodeId, halfStars] of [
        [user, e1, 8],
        [user, e2, 6],
        [other, e1, 4],
      ] as const) {
        await run(tx, who, (d, u) => markEpisodeWatched(d, u, { episodeId }));
        await run(tx, who, (d, u) => setRating(d, u, { episodeId, halfStars }));
      }
      await run(tx, user, (d, u) =>
        unmarkEpisodeWatched(d, u, { episodeId: e1 }),
      );

      const mine = await run(tx, user, (d, u) =>
        getMyRatings(d, u, { titleId: c.seriesId }),
      );
      expect(mine).toEqual({
        ok: true,
        value: [{ episodeId: e2, halfStars: 6 }],
      });
      // A média perde só a nota apagada; a de outra pessoa continua.
      const summary = await run(tx, user, (d) =>
        getTitleRatingSummary(d, { titleId: c.seriesId }),
      );
      expect(summary).toMatchObject({
        value: {
          overall: { average: 5, count: 2 },
          bySeason: { 1: { average: 5, count: 2 } },
          byEpisode: { [e1]: { average: 4, count: 1 } },
        },
      });

      await run(tx, user, (d, u) =>
        markEpisodeWatched(d, u, { episodeId: e1 }),
      );
      const again = await run(tx, user, (d, u) =>
        getMyRatings(d, u, { titleId: c.seriesId }),
      );
      expect(again).toEqual(mine);
    }));

  it("item revisto mantém a nota até sair o último registro", () =>
    inRollback(async (tx) => {
      const user = await createUser(tx);
      const c = await createCatalog(tx);
      const episodeId = c.ep.S1E1;
      await run(tx, user, (d, u) => markEpisodeWatched(d, u, { episodeId }));
      await run(tx, user, (d, u) => rewatchEpisode(d, u, { episodeId }));
      await run(tx, user, (d, u) =>
        markMovieWatched(d, u, { titleId: c.movieId }),
      );
      await run(tx, user, (d, u) => rewatchMovie(d, u, { titleId: c.movieId }));
      await run(tx, user, (d, u) =>
        setRating(d, u, { episodeId, halfStars: 8 }),
      );
      await run(tx, user, (d, u) =>
        setRating(d, u, { titleId: c.movieId, halfStars: 9 }),
      );

      const ratingsNow = async () => [
        await run(tx, user, (d, u) =>
          getMyRatings(d, u, { titleId: c.seriesId }),
        ),
        await run(tx, user, (d, u) =>
          getMyRatings(d, u, { titleId: c.movieId }),
        ),
      ];
      const unmarkBoth = async () => {
        await run(tx, user, (d, u) =>
          unmarkEpisodeWatched(d, u, { episodeId }),
        );
        await run(tx, user, (d, u) =>
          unmarkMovieWatched(d, u, { titleId: c.movieId }),
        );
      };

      await unmarkBoth();
      expect(await ratingsNow()).toMatchObject([
        { value: [{ episodeId, halfStars: 8 }] },
        { value: [{ episodeId: null, halfStars: 9 }] },
      ]);
      await unmarkBoth();
      expect(await ratingsNow()).toMatchObject([{ value: [] }, { value: [] }]);
      const summary = await run(tx, user, (d) =>
        getTitleRatingSummary(d, { titleId: c.movieId }),
      );
      expect(summary).toMatchObject({ value: { overall: null } });
    }));

  it("série não recebe nota", () =>
    inRollback(async (tx) => {
      const user = await createUser(tx);
      const c = await createCatalog(tx);
      const result = await run(tx, user, (d, u) =>
        setRating(d, u, { titleId: c.seriesId, halfStars: 8 }),
      );
      expect(result).toMatchObject({ error: { code: "NOT_RATABLE" } });
    }));

  it("cada usuário só vê e apaga as próprias notas", () =>
    inRollback(async (tx) => {
      const [a, b] = [await createUser(tx), await createUser(tx)];
      const c = await createCatalog(tx);
      for (const [user, stars] of [
        [a, 10],
        [b, 4],
      ] as const) {
        await run(tx, user, (d, u) =>
          markEpisodeWatched(d, u, { episodeId: c.ep.S1E1 }),
        );
        await run(tx, user, (d, u) =>
          setRating(d, u, { episodeId: c.ep.S1E1, halfStars: stars }),
        );
      }
      await run(tx, a, (d, u) => deleteRating(d, u, { episodeId: c.ep.S1E1 }));
      const mineB = await run(tx, b, (d, u) =>
        getMyRatings(d, u, { titleId: c.seriesId }),
      );
      expect(mineB).toEqual({
        ok: true,
        value: [{ episodeId: c.ep.S1E1, halfStars: 4 }],
      });
    }));

  it("a média soma todos os usuários, por temporada e na série", () =>
    inRollback(async (tx) => {
      const [a, b, viewer] = [
        await createUser(tx),
        await createUser(tx),
        await createUser(tx),
      ];
      const c = await createCatalog(tx);
      for (const [user, episode, stars] of [
        [a, c.ep.S1E1, 10],
        [b, c.ep.S1E1, 6],
        [a, c.ep.S1E2, 8],
        [a, c.ep.S2E1, 2],
      ] as const) {
        await run(tx, user, (d, u) =>
          markEpisodeWatched(d, u, { episodeId: episode }),
        );
        await run(tx, user, (d, u) =>
          setRating(d, u, { episodeId: episode, halfStars: stars }),
        );
      }
      // Quem não deu nenhuma nota também vê as médias, sem ver nota de ninguém.
      const result = await run(tx, viewer, (d) =>
        getTitleRatingSummary(d, { titleId: c.seriesId }),
      );
      expect(result).toEqual({
        ok: true,
        value: {
          overall: { average: 6.5, count: 4 },
          bySeason: {
            1: { average: 8, count: 3 },
            2: { average: 2, count: 1 },
          },
          byEpisode: {
            [c.ep.S1E1]: { average: 8, count: 2 },
            [c.ep.S1E2]: { average: 8, count: 1 },
            [c.ep.S2E1]: { average: 2, count: 1 },
          },
        },
      });
    }));
});
