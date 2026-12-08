import { afterAll, describe, expect, it } from "vitest";
import { getEpisodeView } from "@/domain/episode/get-episode";
import { createEpisodeRepository } from "./episode-repository";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";
import type { Tx } from "./client";
import { createRatingRepository } from "./rating-repository";
import {
  episodes,
  ratings,
  seasons,
  titles,
  titleTranslations,
  watchEvents,
} from "./schema";

// Leitura de um episódio (#560) contra o banco de teste, pelo mesmo caminho
// da borda: catálogo e média sem login; estado do usuário dentro do `withUser`.
afterAll(closeTestDb);

// Série com um especial e duas temporadas (S1E1, S1E2, S2E1) e um filme.
async function createCatalog(tx: Tx) {
  const [series] = await tx
    .insert(titles)
    .values({ mediaType: "tv", originalTitle: "Série" })
    .returning({ id: titles.id });
  await tx.insert(titleTranslations).values({
    titleId: series.id,
    locale: "pt-BR",
    title: "Série traduzida",
  });
  const ep: Record<string, string> = {};
  for (const [season, count] of [
    [0, 1],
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
        .values({
          seasonId: s.id,
          episodeNumber: n,
          name: `S${season}E${n}`,
          airDate: "2020-01-01",
          runtime: 40,
          stillPath: n === 2 ? "/still2.jpg" : null,
        })
        .returning({ id: episodes.id });
      ep[`S${season}E${n}`] = e.id;
    }
  }
  return { seriesId: series.id, ep };
}

const NOT_FOUND = "99999999-9999-4999-8999-999999999999";

describe("leitura de episódio no banco", () => {
  it("episódio inexistente", () =>
    inRollback(async (tx) => {
      const r = await getEpisodeView(
        {
          episodes: createEpisodeRepository(tx),
          ratings: createRatingRepository(tx),
        },
        null,
        { episodeId: NOT_FOUND },
      );
      expect(r).toMatchObject({
        ok: false,
        error: { code: "EPISODE_NOT_FOUND" },
      });
    }));

  it("usuário logado, não visto: catálogo, vizinhos e estado vazio", () =>
    inRollback(async (tx) => {
      const user = await createUser(tx);
      const c = await createCatalog(tx);
      const r = await asUser(tx, user, (utx) =>
        getEpisodeView(
          {
            episodes: createEpisodeRepository(utx),
            ratings: createRatingRepository(utx),
          },
          { id: user },
          { episodeId: c.ep.S1E2 },
        ),
      );
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      expect(r.value).toMatchObject({
        name: "S1E2",
        seasonNumber: 1,
        episodeNumber: 2,
        airDate: "2020-01-01",
        runtime: 40,
        stillPath: "/still2.jpg",
        title: { id: c.seriesId, title: "Série traduzida" },
        previous: { id: c.ep.S1E1 },
        next: { id: c.ep.S2E1 },
        average: null,
        user: { watched: false, records: [], halfStars: null },
      });
    }));

  it("vizinhos: regulares não cruzam com especiais", () =>
    inRollback(async (tx) => {
      const c = await createCatalog(tx);
      const repo = createEpisodeRepository(tx);
      const first = await repo.findDetail(c.ep.S1E1, "pt-BR");
      expect(first?.previous).toBeNull();
      const last = await repo.findDetail(c.ep.S2E1, "pt-BR");
      expect(last?.next).toBeNull();
      const special = await repo.findDetail(c.ep.S0E1, "pt-BR");
      expect(special?.previous).toBeNull();
      expect(special?.next).toBeNull();
    }));

  it("visto com nota: estado próprio e média sem identificar ninguém", () =>
    inRollback(async (tx) => {
      const user = await createUser(tx);
      const other = await createUser(tx);
      const c = await createCatalog(tx);
      await tx.insert(watchEvents).values({
        userId: user,
        titleId: c.seriesId,
        episodeId: c.ep.S1E1,
        watchedAt: new Date("2026-01-02T12:00:00Z"),
        watchedAtPrecision: "day",
        source: "live",
      });
      await tx.insert(ratings).values([
        {
          userId: user,
          titleId: c.seriesId,
          episodeId: c.ep.S1E1,
          halfStars: 10,
        },
        {
          userId: other,
          titleId: c.seriesId,
          episodeId: c.ep.S1E1,
          halfStars: 6,
        },
      ]);

      const r = await asUser(tx, user, (utx) =>
        getEpisodeView(
          {
            episodes: createEpisodeRepository(utx),
            ratings: createRatingRepository(utx),
          },
          { id: user },
          { episodeId: c.ep.S1E1 },
        ),
      );
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      expect(r.value.user).toMatchObject({ watched: true, halfStars: 10 });
      expect(r.value.user?.records).toHaveLength(1);
      expect(r.value.average).toEqual({ average: 8, count: 2 });
    }));

  it("visitante: só catálogo e média", () =>
    inRollback(async (tx) => {
      const user = await createUser(tx);
      const c = await createCatalog(tx);
      await tx.insert(ratings).values({
        userId: user,
        titleId: c.seriesId,
        episodeId: c.ep.S1E1,
        halfStars: 8,
      });
      const r = await getEpisodeView(
        {
          episodes: createEpisodeRepository(tx),
          ratings: createRatingRepository(tx),
        },
        null,
        { episodeId: c.ep.S1E1 },
      );
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      expect(r.value.user).toBeNull();
      expect(r.value.average).toEqual({ average: 8, count: 1 });
    }));
});
