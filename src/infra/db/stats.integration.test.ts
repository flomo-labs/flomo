import { afterAll, describe, expect, it } from "vitest";
import { createStatsRepository } from "./stats-repository";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";
import type { Tx } from "./client";
import {
  episodes,
  genres,
  seasons,
  titleGenres,
  titles,
  userTitles,
  watchEvents,
} from "./schema";

// Exercita a migration 0078 e 0080: funções app.stats_* (resumo, série, notas e
// biblioteca), só do próprio usuário, no fuso America/Sao_Paulo.
afterAll(closeTestDb);

type Precision = "exact" | "day" | "month" | "year" | "unknown";
type Source = "live" | "backfill" | "import_tvtime";

async function createCatalog(tx: Tx) {
  const [series] = await tx
    .insert(titles)
    .values({ mediaType: "tv", originalTitle: "Série", runtime: 40 })
    .returning({ id: titles.id });
  const [movie] = await tx
    .insert(titles)
    .values({ mediaType: "movie", originalTitle: "Filme", runtime: 100 })
    .returning({ id: titles.id });
  const [hidden] = await tx
    .insert(titles)
    .values({ mediaType: "movie", originalTitle: "Oculto", runtime: 90 })
    .returning({ id: titles.id });
  const [season] = await tx
    .insert(seasons)
    .values({ titleId: series.id, seasonNumber: 1 })
    .returning({ id: seasons.id });
  const [ep1, ep2] = await tx
    .insert(episodes)
    .values([
      { seasonId: season.id, episodeNumber: 1, runtime: 50 },
      { seasonId: season.id, episodeNumber: 2 },
    ])
    .returning({ id: episodes.id });
  return {
    seriesId: series.id,
    movieId: movie.id,
    hiddenId: hidden.id,
    ep1: ep1.id,
    ep2: ep2.id,
  };
}

type Catalog = Awaited<ReturnType<typeof createCatalog>>;

async function seed(tx: Tx, userId: string, c: Catalog) {
  await asUser(tx, userId, async (utx) => {
    await utx.insert(userTitles).values([
      { userId, titleId: c.seriesId, status: "watching" },
      { userId, titleId: c.movieId, status: "watched" },
      { userId, titleId: c.hiddenId, status: "watched", hidden: true },
    ]);
    const ev = (
      titleId: string,
      episodeId: string | null,
      watchedAt: string | null,
      precision: Precision,
      source: Source,
      rating: number | null = null,
    ) =>
      utx.insert(watchEvents).values({
        userId,
        titleId,
        episodeId,
        watchedAt: watchedAt ? new Date(watchedAt) : null,
        watchedAtPrecision: precision,
        source,
        ratingHalfStars: rating,
      });
    // Ep 1 visto e revisto no mesmo dia local (01:30Z = 22:30 do dia anterior).
    await ev(c.seriesId, c.ep1, "2026-12-11T01:30:00Z", "exact", "live", 8);
    await ev(c.seriesId, c.ep1, "2026-12-12T15:00:00Z", "exact", "live");
    // Ep 2 importado só com o dia; minutos vêm da série (40).
    await ev(c.seriesId, c.ep2, "2026-12-12T12:00:00Z", "day", "import_tvtime");
    // Filme retroativo no app, só com o mês, e outro sem data.
    await ev(c.movieId, null, "2026-11-01T12:00:00Z", "month", "backfill", 9);
    await ev(c.movieId, null, null, "unknown", "backfill");
    // Título oculto não conta.
    await ev(c.hiddenId, null, "2026-12-12T12:00:00Z", "exact", "live");
  });
}

describe("app.stats_*", () => {
  it("usuário sem histórico recebe tudo vazio", () =>
    inRollback(async (tx) => {
      const user = await createUser(tx);
      const repo = await asUser(tx, user, async (utx) => {
        const r = createStatsRepository(utx);
        return {
          summary: await r.summary({
            bucket: "day",
            from: "2026-12-01",
            to: "2026-12-31",
            prevFrom: "2026-11-01",
            prevTo: "2026-11-30",
          }),
          series: await r.series({ bucket: "day", from: null, to: null }),
          library: await r.library(),
        };
      });
      expect(repo).toEqual({ summary: [], series: [], library: [] });
    }));

  it("série por dia: fuso de São Paulo, rever conta cada visualização, origens separadas", () =>
    inRollback(async (tx) => {
      const user = await createUser(tx);
      await seed(tx, user, await createCatalog(tx));
      const rows = await asUser(tx, user, (utx) =>
        createStatsRepository(utx).series({
          bucket: "day",
          from: "2026-12-01",
          to: "2026-12-31",
        }),
      );
      expect(rows).toEqual([
        // 22:30 de 10/12 em São Paulo
        {
          bucketStart: "2026-12-10",
          source: "app",
          episodes: 1,
          movies: 0,
          minutes: 50,
        },
        {
          bucketStart: "2026-12-12",
          source: "app",
          episodes: 1,
          movies: 0,
          minutes: 50,
        },
        {
          bucketStart: "2026-12-12",
          source: "imported",
          episodes: 1,
          movies: 0,
          minutes: 40,
        },
      ]);
    }));

  it("precisão menor só entra em balde igual ou maior", () =>
    inRollback(async (tx) => {
      const user = await createUser(tx);
      await seed(tx, user, await createCatalog(tx));
      const [byMonth, byYear] = await asUser(tx, user, async (utx) => {
        const r = createStatsRepository(utx);
        return [
          await r.series({
            bucket: "month",
            from: "2026-01-01",
            to: "2026-12-31",
          }),
          await r.series({ bucket: "year", from: null, to: null }),
        ];
      });
      // O filme com mês aparece em novembro (balde mês), o resto em dezembro.
      expect(
        byMonth.map((x) => [x.bucketStart, x.source, x.episodes, x.movies]),
      ).toEqual([
        ["2026-11-01", "app", 0, 1],
        ["2026-12-01", "app", 2, 0],
        ["2026-12-01", "imported", 1, 0],
      ]);
      expect(byYear).toHaveLength(2);
    }));

  it("resumo: itens únicos, minutos de toda visualização, anterior e sem data", () =>
    inRollback(async (tx) => {
      const user = await createUser(tx);
      await seed(tx, user, await createCatalog(tx));
      const rows = await asUser(tx, user, (utx) =>
        createStatsRepository(utx).summary({
          bucket: "day",
          from: "2026-12-01",
          to: "2026-12-31",
          prevFrom: "2026-11-01",
          prevTo: "2026-11-30",
        }),
      );
      const get = (period: string, source: string) =>
        rows.find((r) => r.period === period && r.source === source);
      // Ep 1 visto duas vezes: 1 item, 100 min; 8 meias estrelas de nota.
      expect(get("current", "app")).toMatchObject({
        episodes: 1,
        movies: 0,
        minutes: 100,
        ratingsCount: 1,
        halfStarsSum: 8,
      });
      expect(get("current", "imported")).toMatchObject({
        episodes: 1,
        minutes: 40,
      });
      // Novembro: o filme só com o mês não cabe em balde dia, vira sem data.
      expect(get("previous", "app")).toBeUndefined();
      expect(get("undated", "app")).toMatchObject({ movies: 1, minutes: 200 });
    }));

  it("primeiro dia com data, em qualquer precisão", () =>
    inRollback(async (tx) => {
      const user = await createUser(tx);
      await seed(tx, user, await createCatalog(tx));
      const first = await asUser(tx, user, (utx) =>
        createStatsRepository(utx).firstDay(),
      );
      // O filme com mês foi gravado em 1/11 às 12:00 UTC.
      expect(first).toBe("2026-11-01");
    }));

  it("notas por meia estrela e biblioteca sem ocultos", () =>
    inRollback(async (tx) => {
      const user = await createUser(tx);
      await seed(tx, user, await createCatalog(tx));
      const [ratings, library] = await asUser(tx, user, async (utx) => {
        const r = createStatsRepository(utx);
        return [
          await r.ratings({ bucket: "month", from: null, to: null }),
          await r.library(),
        ];
      });
      expect(ratings).toEqual([
        { source: "app", halfStars: 8, total: 1 },
        { source: "app", halfStars: 9, total: 1 },
      ]);
      expect(library).toEqual([
        { status: "watched", total: 1 },
        { status: "watching", total: 1 },
      ]);
    }));

  it("só enxerga o próprio histórico e recusa balde inválido", () =>
    inRollback(async (tx) => {
      const owner = await createUser(tx);
      const other = await createUser(tx);
      await seed(tx, owner, await createCatalog(tx));
      const seen = await asUser(tx, other, async (utx) => {
        const r = createStatsRepository(utx);
        return [
          await r.series({ bucket: "year", from: null, to: null }),
          await r.library(),
        ];
      });
      expect(seen).toEqual([[], []]);
      await expect(
        asUser(tx, owner, (utx) =>
          createStatsRepository(utx).series({
            bucket: "week" as never,
            from: null,
            to: null,
          }),
        ),
      ).rejects.toBeTruthy();
    }));

  it("notas por tipo e gêneros: títulos distintos, por origem, sem ocultos", () =>
    inRollback(async (tx) => {
      const user = await createUser(tx);
      const c = await createCatalog(tx);
      await seed(tx, user, c);
      const [drama, comedia] = await tx
        .insert(genres)
        .values([{ name: "Drama" }, { name: "Comédia" }])
        .returning({ id: genres.id });
      await tx.insert(titleGenres).values([
        { titleId: c.seriesId, genreId: drama.id },
        { titleId: c.seriesId, genreId: comedia.id },
        { titleId: c.movieId, genreId: drama.id },
        { titleId: c.hiddenId, genreId: comedia.id },
      ]);
      const [ratings, genreRows] = await asUser(tx, user, async (utx) => {
        const r = createStatsRepository(utx);
        const q = { bucket: "month", from: null, to: null } as const;
        return [await r.ratingsByType(q), await r.genres(q)];
      });
      expect(ratings).toEqual([
        { source: "app", isMovie: false, halfStars: 8, total: 1 },
        { source: "app", isMovie: true, halfStars: 9, total: 1 },
      ]);
      const pick = (source: string, isMovie: boolean) =>
        genreRows
          .filter((g) => g.source === source && g.isMovie === isMovie)
          .map((g) => [g.genreName, g.total])
          .sort();
      // Série vista duas vezes no app (ep 1) conta uma vez por gênero.
      expect(pick("app", false)).toEqual([
        ["Comédia", 1],
        ["Drama", 1],
      ]);
      expect(pick("imported", false)).toEqual([
        ["Comédia", 1],
        ["Drama", 1],
      ]);
      // Filme só com o mês entra no balde mês; oculto nunca.
      expect(pick("app", true)).toEqual([["Drama", 1]]);
    }));
});

describe("topTitles (Resumo do ano)", () => {
  it("ordena por tipo, sem ocultos, sem data e fora do ano de São Paulo", () =>
    inRollback(async (tx) => {
      const user = await createUser(tx);
      const c = await createCatalog(tx);
      await seed(tx, user, c);
      const rows = await asUser(tx, user, async (utx) => {
        // 23:30 de 31/12/2025 em São Paulo: fica fora de 2026.
        await utx.insert(watchEvents).values({
          userId: user,
          titleId: c.movieId,
          episodeId: null,
          watchedAt: new Date("2026-01-01T02:30:00Z"),
          watchedAtPrecision: "exact",
          source: "live",
        });
        return createStatsRepository(utx).topTitles({ year: 2026, limit: 5 });
      });
      expect(rows).toEqual([
        {
          titleId: c.seriesId,
          isMovie: false,
          name: "Série",
          posterPath: null,
          views: 3,
          minutes: 140,
        },
        {
          titleId: c.movieId,
          isMovie: true,
          name: "Filme",
          posterPath: null,
          views: 1,
          minutes: 100,
        },
      ]);
    }));

  it("desempata filmes pela nota e depois pelo mais recente, com limite por tipo", () =>
    inRollback(async (tx) => {
      const user = await createUser(tx);
      const movies = await tx
        .insert(titles)
        .values(
          ["Sem nota antigo", "Sem nota recente", "Com nota", "Revisto"].map(
            (originalTitle) => ({ mediaType: "movie", originalTitle }),
          ),
        )
        .returning({ id: titles.id });
      const [old, recent, rated, rewatched] = movies.map((m) => m.id);
      const c = await createCatalog(tx);
      await seed(tx, user, c);
      const [all, first] = await asUser(tx, user, async (utx) => {
        await utx.insert(userTitles).values(
          movies.map((m) => ({
            userId: user,
            titleId: m.id,
            status: "watched" as const,
          })),
        );
        const ev = (titleId: string, day: string, rating?: number) => ({
          userId: user,
          titleId,
          watchedAt: new Date(`2025-${day}T15:00:00Z`),
          watchedAtPrecision: "day" as const,
          source: "live" as const,
          ratingHalfStars: rating,
        });
        await utx
          .insert(watchEvents)
          .values([
            ev(old, "01-10"),
            ev(recent, "05-10"),
            ev(rated, "02-10", 9),
            ev(rewatched, "01-01"),
            ev(rewatched, "01-02"),
          ]);
        const repo = createStatsRepository(utx);
        return [
          await repo.topTitles({ year: 2025, limit: 5 }),
          await repo.topTitles({ year: 2025, limit: 1 }),
        ];
      });
      expect(all.map((r) => r.titleId)).toEqual([
        rewatched,
        rated,
        recent,
        old,
      ]);
      expect(first.map((r) => r.titleId)).toEqual([rewatched]);
      // O limite vale para cada tipo: uma série e um filme.
      const both = await asUser(tx, user, (utx) =>
        createStatsRepository(utx).topTitles({ year: 2026, limit: 1 }),
      );
      expect(both.map((r) => r.titleId)).toEqual([c.seriesId, c.movieId]);
    }));

  it("não lê o histórico de outra pessoa e respeita o limite", () =>
    inRollback(async (tx) => {
      const user = await createUser(tx);
      const other = await createUser(tx);
      const c = await createCatalog(tx);
      await seed(tx, user, c);
      const [mine, theirs] = [
        await asUser(tx, user, (utx) =>
          createStatsRepository(utx).topTitles({ year: 2026, limit: 0 }),
        ),
        await asUser(tx, other, (utx) =>
          createStatsRepository(utx).topTitles({ year: 2026, limit: 5 }),
        ),
      ];
      expect(mine).toEqual([]);
      expect(theirs).toEqual([]);
    }));
});
