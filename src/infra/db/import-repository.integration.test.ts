import { and, eq } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import {
  commitImport,
  resolvedFromPending,
  splitEntries,
  undoImport,
  type ImportDeps,
  type Prepared,
} from "@/domain/import/apply";
import type { Tx } from "./client";
import { createEpisodeRepository } from "./episode-repository";
import { createImportRepository } from "./import-repository";
import { purgeExpiredUndo } from "@/domain/import/undo";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";
import { createLibraryRepository } from "./library-repository";
import {
  episodes,
  importBatches,
  importChanges,
  ratings,
  seasons,
  titles,
  userEpisodeProgress,
  userTitles,
  watchEvents,
} from "./schema";

// Gravação da importação (#223) contra o banco de teste: idempotência, nunca
// sobrescrever e desfazer só o que o lote criou.
afterAll(closeTestDb);

const NOW = new Date("2026-12-06T12:00:00Z");
const SHOW = { mediaType: "tv", externalId: "1" } as const;

async function catalog(tx: Tx) {
  const [series] = await tx
    .insert(titles)
    .values({ mediaType: "tv", originalTitle: "Série" })
    .returning({ id: titles.id });
  const [movie] = await tx
    .insert(titles)
    .values({ mediaType: "movie", originalTitle: "Filme" })
    .returning({ id: titles.id });
  const [s1] = await tx
    .insert(seasons)
    .values({ titleId: series.id, seasonNumber: 1 })
    .returning({ id: seasons.id });
  const ep: string[] = [];
  for (const n of [1, 2]) {
    const [e] = await tx
      .insert(episodes)
      .values({ seasonId: s1.id, episodeNumber: n, airDate: "2020-01-01" })
      .returning({ id: episodes.id });
    ep.push(e.id);
  }
  return { seriesId: series.id, movieId: movie.id, ep };
}

function deps(tx: Tx): ImportDeps {
  return {
    imports: createImportRepository(tx),
    library: createLibraryRepository(tx),
    now: () => NOW,
  };
}

const params = (prepared: Prepared[], batchId: string | null = null) => ({
  batchId,
  source: "tvtime" as const,
  fileFormat: "tvtime_gdpr",
  prepared,
  pending: [],
  skipped: 0,
});

const episode = (titleId: string, number: number, halfStars: number | null) =>
  ({
    kind: "episode",
    show: SHOW,
    seriesTvdb: 100,
    season: 1,
    number,
    watchedAt: "2020-03-01T12:00:00.000Z",
    precision: "day",
    halfStars,
    rawTitle: "Série",
    titleId,
  }) satisfies Prepared;

const movie = (titleId: string, halfStars: number | null) =>
  ({
    kind: "movie",
    ref: { mediaType: "movie", externalId: "2" },
    watched: true,
    watchlist: false,
    watchedAt: null,
    precision: "unknown",
    halfStars,
    rawTitle: "Filme",
    year: 2010,
    titleId,
  }) satisfies Prepared;

describe("importação: gravação (#223)", () => {
  it("grava o que é novo, não mexe no que existe e reimportar não duplica", async () => {
    await inRollback(async (tx) => {
      const a = await createUser(tx, { full_name: "Pessoa A" });
      const c = await catalog(tx);
      const items = [
        episode(c.seriesId, 1, 8),
        episode(c.seriesId, 2, 6),
        movie(c.movieId, 9),
      ];
      await asUser(tx, a, async (utx) => {
        // A pessoa já tinha o episódio 1 visto, sem data, com nota 10.
        await utx
          .insert(userTitles)
          .values({ userId: a, titleId: c.seriesId, status: "paused" });
        await utx
          .insert(userEpisodeProgress)
          .values({ userId: a, titleId: c.seriesId, episodeId: c.ep[0] });
        await utx.insert(watchEvents).values({
          userId: a,
          titleId: c.seriesId,
          episodeId: c.ep[0],
          watchedAtPrecision: "unknown",
          source: "live",
        });
        await utx.insert(ratings).values({
          userId: a,
          titleId: c.seriesId,
          episodeId: c.ep[0],
          halfStars: 10,
        });

        const first = await commitImport(deps(utx), { id: a }, params(items));
        expect(first.ok && first.value).toMatchObject({
          imported: 2,
          merged: 1,
        });
        const batchId = first.ok ? first.value.batchId : "";

        // O que existia ficou como estava.
        const [status] = await utx
          .select({ status: userTitles.status })
          .from(userTitles)
          .where(eq(userTitles.titleId, c.seriesId));
        expect(status.status).toBe("paused");
        const [oldRating] = await utx
          .select({ n: ratings.halfStars })
          .from(ratings)
          .where(eq(ratings.episodeId, c.ep[0]));
        expect(oldRating.n).toBe(10);
        expect(await utx.select().from(userEpisodeProgress)).toHaveLength(2);

        // Reimportar o mesmo conteúdo não grava nada de novo.
        const again = await commitImport(
          deps(utx),
          { id: a },
          params(items, batchId),
        );
        expect(again.ok && again.value).toMatchObject({
          imported: 0,
          merged: 3,
        });
        expect(await utx.select().from(watchEvents)).toHaveLength(3);
        expect(await utx.select().from(ratings)).toHaveLength(3);
      });
    });
  });

  it("desfazer apaga só o que o lote criou", async () => {
    await inRollback(async (tx) => {
      const a = await createUser(tx, { full_name: "Pessoa A" });
      const c = await catalog(tx);
      await asUser(tx, a, async (utx) => {
        await utx
          .insert(userEpisodeProgress)
          .values({ userId: a, titleId: c.seriesId, episodeId: c.ep[0] });
        await utx.insert(userTitles).values({
          userId: a,
          titleId: c.seriesId,
          status: "watching",
        });
        const done = await commitImport(
          deps(utx),
          { id: a },
          params([
            episode(c.seriesId, 1, null),
            episode(c.seriesId, 2, 6),
            movie(c.movieId, 9),
          ]),
        );
        if (!done.ok) throw new Error("falhou");
        const undone = await undoImport(
          deps(utx),
          { id: a },
          done.value.batchId,
        );
        expect(undone.ok).toBe(true);

        // Fica o episódio 1 de antes e a série; some o resto.
        const progress = await utx.select().from(userEpisodeProgress);
        expect(progress.map((p) => p.episodeId)).toEqual([c.ep[0]]);
        expect(await utx.select().from(watchEvents)).toHaveLength(0);
        expect(await utx.select().from(ratings)).toHaveLength(0);
        const lib = await utx.select().from(userTitles);
        expect(lib.map((l) => l.titleId)).toEqual([c.seriesId]);
        const [batch] = await utx
          .select({ status: importBatches.status })
          .from(importBatches)
          .where(and(eq(importBatches.userId, a)));
        expect(batch.status).toBe("undone");

        // Desfazer de novo não é possível.
        const twice = await undoImport(
          deps(utx),
          { id: a },
          done.value.batchId,
        );
        expect(!twice.ok && twice.error.code).toBe("BATCH_UNDONE");
      });
    });
  });

  it("depois do prazo o desfazer é recusado e só o material de desfazer some", async () => {
    await inRollback(async (tx) => {
      const a = await createUser(tx, { full_name: "Pessoa A" });
      const c = await catalog(tx);
      await asUser(tx, a, async (utx) => {
        // Série em Quero ver: o episódio do lote muda o que já existia.
        await utx
          .insert(userTitles)
          .values({ userId: a, titleId: c.seriesId, status: "watchlist" });
        const done = await commitImport(
          deps(utx),
          { id: a },
          params([episode(c.seriesId, 1, null)]),
        );
        if (!done.ok) throw new Error("falhou");
        const changes = () => utx.select().from(importChanges);
        expect((await changes()).length).toBeGreaterThan(0);
        const later = new Date(Date.now() + 92 * 24 * 60 * 60 * 1000);

        await purgeExpiredUndo(createImportRepository(utx), a, new Date());
        expect((await changes()).length).toBeGreaterThan(0);

        const refused = await undoImport(
          deps(utx),
          { id: a },
          done.value.batchId,
          later,
        );
        expect(!refused.ok && refused.error.code).toBe("UNDO_EXPIRED");

        await purgeExpiredUndo(createImportRepository(utx), a, later);
        expect(await changes()).toHaveLength(0);
        expect(await utx.select().from(watchEvents)).toHaveLength(1);
      });
    });
  });

  it("desfazer apaga a nota, mesmo trocada, do item que deixa de estar assistido", async () => {
    await inRollback(async (tx) => {
      const a = await createUser(tx, { full_name: "Pessoa A" });
      const c = await catalog(tx);
      await asUser(tx, a, async (utx) => {
        const done = await commitImport(
          deps(utx),
          { id: a },
          params([movie(c.movieId, 9)]),
        );
        if (!done.ok) throw new Error("falhou");
        await utx
          .update(ratings)
          .set({ halfStars: 4 })
          .where(eq(ratings.titleId, c.movieId));
        await undoImport(deps(utx), { id: a }, done.value.batchId);
        expect(await utx.select().from(ratings)).toHaveLength(0);
      });
    });
  });

  it("desfazer mantém a nota do episódio que tem registro de fora do lote", async () => {
    await inRollback(async (tx) => {
      const a = await createUser(tx, { full_name: "Pessoa A" });
      const c = await catalog(tx);
      await asUser(tx, a, async (utx) => {
        const done = await commitImport(
          deps(utx),
          { id: a },
          params([episode(c.seriesId, 1, 6)]),
        );
        if (!done.ok) throw new Error("falhou");
        // Depois, a pessoa registrou o episódio de novo.
        await utx.insert(watchEvents).values({
          userId: a,
          titleId: c.seriesId,
          episodeId: c.ep[0],
          watchedAtPrecision: "unknown",
          source: "live",
        });
        await utx.update(ratings).set({ halfStars: 4 });
        await undoImport(deps(utx), { id: a }, done.value.batchId);
        expect(await utx.select().from(ratings)).toHaveLength(1);
      });
    });
  });

  it("só melhora o que já existe: preenche vazios, sobe Quero ver e o desfazer devolve", async () => {
    await inRollback(async (tx) => {
      const a = await createUser(tx, { full_name: "Pessoa A" });
      const c = await catalog(tx);
      await asUser(tx, a, async (utx) => {
        // Série em Quero ver, episódio 1 visto sem data e sem nota; filme visto
        // sem data com nota 10 (a dela).
        await utx
          .insert(userTitles)
          .values({ userId: a, titleId: c.seriesId, status: "watchlist" });
        await utx
          .insert(userTitles)
          .values({ userId: a, titleId: c.movieId, status: "watched" });
        await utx
          .insert(userEpisodeProgress)
          .values({ userId: a, titleId: c.seriesId, episodeId: c.ep[0] });
        await utx.insert(watchEvents).values([
          {
            userId: a,
            titleId: c.seriesId,
            episodeId: c.ep[0],
            watchedAtPrecision: "unknown",
            source: "live",
          },
          {
            userId: a,
            titleId: c.movieId,
            watchedAtPrecision: "unknown",
            source: "live",
          },
        ]);
        await utx.insert(ratings).values({
          userId: a,
          titleId: c.movieId,
          halfStars: 10,
        });

        const done = await commitImport(
          deps(utx),
          { id: a },
          params([
            episode(c.seriesId, 1, 8),
            episode(c.seriesId, 2, null),
            {
              ...movie(c.movieId, 4),
              watchedAt: "2019-05-01T12:00:00.000Z",
              precision: "day" as const,
            },
          ]),
        );
        if (!done.ok) throw new Error("falhou");
        expect(done.value.conflicts).toMatchObject({
          datesFilled: 2,
          ratingsFilled: 1,
          ratingsKept: 1,
          seriesPromoted: 1,
        });

        const [lib] = await utx
          .select({ status: userTitles.status })
          .from(userTitles)
          .where(eq(userTitles.titleId, c.seriesId));
        expect(lib.status).toBe("watching");
        const [p1] = await utx
          .select({ at: userEpisodeProgress.watchedAt })
          .from(userEpisodeProgress)
          .where(eq(userEpisodeProgress.episodeId, c.ep[0]));
        expect(p1.at?.toISOString()).toBe("2020-03-01T12:00:00.000Z");
        const [r1] = await utx
          .select({ n: ratings.halfStars })
          .from(ratings)
          .where(eq(ratings.episodeId, c.ep[0]));
        expect(r1.n).toBe(8);
        // A nota que ela já tinha no filme não muda.
        const [r2] = await utx
          .select({ n: ratings.halfStars })
          .from(ratings)
          .where(eq(ratings.titleId, c.movieId));
        expect(r2.n).toBe(10);

        // Reimportar não muda mais nada.
        const again = await commitImport(
          deps(utx),
          { id: a },
          params(
            [episode(c.seriesId, 1, 8), episode(c.seriesId, 2, null)],
            done.value.batchId,
          ),
        );
        expect(again.ok && again.value.conflicts.datesFilled).toBe(0);

        // Desfazer devolve tudo ao que era.
        const undone = await undoImport(
          deps(utx),
          { id: a },
          done.value.batchId,
        );
        expect(undone.ok).toBe(true);
        const [back] = await utx
          .select({ status: userTitles.status })
          .from(userTitles)
          .where(eq(userTitles.titleId, c.seriesId));
        expect(back.status).toBe("watchlist");
        const events = await utx
          .select({
            at: watchEvents.watchedAt,
            p: watchEvents.watchedAtPrecision,
            ep: watchEvents.episodeId,
          })
          .from(watchEvents);
        expect(events).toHaveLength(2);
        for (const e of events) {
          expect(e.at).toBeNull();
          expect(e.p).toBe("unknown");
        }
        const [p1b] = await utx
          .select({ at: userEpisodeProgress.watchedAt })
          .from(userEpisodeProgress)
          .where(eq(userEpisodeProgress.episodeId, c.ep[0]));
        expect(p1b.at).toBeNull();
        const left = await utx.select().from(ratings);
        expect(left.map((r) => r.halfStars)).toEqual([10]);
      });
    });
  });

  it("desfazer não mexe no que a pessoa mudou depois da importação", async () => {
    await inRollback(async (tx) => {
      const a = await createUser(tx, { full_name: "Pessoa A" });
      const c = await catalog(tx);
      await asUser(tx, a, async (utx) => {
        await utx
          .insert(userTitles)
          .values({ userId: a, titleId: c.seriesId, status: "watchlist" });
        await utx
          .insert(userEpisodeProgress)
          .values({ userId: a, titleId: c.seriesId, episodeId: c.ep[0] });
        await utx.insert(watchEvents).values({
          userId: a,
          titleId: c.seriesId,
          episodeId: c.ep[0],
          watchedAtPrecision: "unknown",
          source: "live",
        });
        const done = await commitImport(
          deps(utx),
          { id: a },
          params([episode(c.seriesId, 2, 6)]),
        );
        if (!done.ok) throw new Error("falhou");
        // Depois, a pessoa pausou a série e trocou a nota.
        await utx
          .update(userTitles)
          .set({ status: "paused" })
          .where(eq(userTitles.titleId, c.seriesId));
        await undoImport(deps(utx), { id: a }, done.value.batchId);
        const [lib] = await utx
          .select({ status: userTitles.status })
          .from(userTitles)
          .where(eq(userTitles.titleId, c.seriesId));
        expect(lib.status).toBe("paused");
      });
    });
  });

  it("uma pessoa não enxerga nem desfaz o lote de outra", async () => {
    await inRollback(async (tx) => {
      const a = await createUser(tx, { full_name: "Pessoa A" });
      const b = await createUser(tx, { full_name: "Pessoa B" });
      const c = await catalog(tx);
      const batchId = await asUser(tx, a, async (utx) => {
        const done = await commitImport(
          deps(utx),
          { id: a },
          params([movie(c.movieId, null)]),
        );
        if (!done.ok) throw new Error("falhou");
        return done.value.batchId;
      });
      await asUser(tx, b, async (utx) => {
        const r = await undoImport(deps(utx), { id: b }, batchId);
        expect(!r.ok && r.error.code).toBe("BATCH_NOT_FOUND");
      });
    });
  });
});

describe("importação: repetições assistidas (#1002)", () => {
  const rewatched = (titleId: string) =>
    ({
      ...episode(titleId, 1, 8),
      extraWatches: [
        { watchedAt: "2022-05-10T12:00:00.000Z", precision: "day" as const },
        { watchedAt: null, precision: "unknown" as const },
      ],
    }) satisfies Prepared;

  const dates = async (utx: Tx, userId: string, episodeId: string) => {
    const state = await createEpisodeRepository(utx).getUserState(
      userId,
      episodeId,
    );
    return state.records.map(
      (r) => r.watchedAt?.toISOString().slice(0, 10) ?? null,
    );
  };

  const progressDates = async (utx: Tx) =>
    (await utx.select().from(userEpisodeProgress)).map(
      (p) => p.watchedAt?.toISOString().slice(0, 10) ?? null,
    );

  it("um registro por vez, o mais recente como atual, e reimportar não duplica", async () => {
    await inRollback(async (tx) => {
      const a = await createUser(tx, { full_name: "Pessoa A" });
      const c = await catalog(tx);
      await asUser(tx, a, async (utx) => {
        const items = [rewatched(c.seriesId)];
        const first = await commitImport(deps(utx), { id: a }, params(items));
        if (!first.ok) throw new Error("falhou");
        expect(first.value.conflicts.rewatchesAdded).toBe(2);
        expect(await dates(utx, a, c.ep[0])).toEqual([
          "2022-05-10",
          "2020-03-01",
          null,
        ]);
        expect(await progressDates(utx)).toEqual(["2022-05-10"]);

        const again = await commitImport(
          deps(utx),
          { id: a },
          params(items, first.value.batchId),
        );
        expect(again.ok && again.value.conflicts.rewatchesAdded).toBe(0);
        expect(await utx.select().from(watchEvents)).toHaveLength(3);
      });
    });
  });

  it("item já importado ganha só o que falta, e o desfazer volta a data", async () => {
    await inRollback(async (tx) => {
      const a = await createUser(tx, { full_name: "Pessoa A" });
      const c = await catalog(tx);
      await asUser(tx, a, async (utx) => {
        const old = await commitImport(
          deps(utx),
          { id: a },
          params([episode(c.seriesId, 1, 8)]),
        );
        const next = await commitImport(
          deps(utx),
          { id: a },
          params([rewatched(c.seriesId)]),
        );
        if (!old.ok || !next.ok) throw new Error("falhou");
        expect(await utx.select().from(watchEvents)).toHaveLength(3);
        expect(await progressDates(utx)).toEqual(["2022-05-10"]);

        await undoImport(deps(utx), { id: a }, next.value.batchId);
        expect(await dates(utx, a, c.ep[0])).toEqual(["2020-03-01"]);
        expect(await progressDates(utx)).toEqual(["2020-03-01"]);
        expect(await utx.select().from(ratings)).toHaveLength(1);
      });
    });
  });

  it("repetição mais antiga não toma o lugar do registro atual", async () => {
    await inRollback(async (tx) => {
      const a = await createUser(tx, { full_name: "Pessoa A" });
      const c = await catalog(tx);
      await asUser(tx, a, async (utx) => {
        await utx.insert(watchEvents).values({
          userId: a,
          titleId: c.seriesId,
          episodeId: c.ep[0],
          watchedAt: new Date("2025-01-01T12:00:00Z"),
          watchedAtPrecision: "day",
          source: "live",
        });
        await utx
          .insert(userEpisodeProgress)
          .values({ userId: a, titleId: c.seriesId, episodeId: c.ep[0] });
        await commitImport(
          deps(utx),
          { id: a },
          params([rewatched(c.seriesId)]),
        );
        // Três vezes no arquivo e uma que já existia: entram duas.
        expect(await dates(utx, a, c.ep[0])).toEqual([
          "2025-01-01",
          "2022-05-10",
          "2020-03-01",
        ]);
      });
    });
  });

  it("desfazer a primeira importação mantém o que a segunda acrescentou", async () => {
    await inRollback(async (tx) => {
      const a = await createUser(tx, { full_name: "Pessoa A" });
      const c = await catalog(tx);
      await asUser(tx, a, async (utx) => {
        const old = await commitImport(
          deps(utx),
          { id: a },
          params([episode(c.seriesId, 1, null)]),
        );
        const next = await commitImport(
          deps(utx),
          { id: a },
          params([rewatched(c.seriesId)]),
        );
        if (!old.ok || !next.ok) throw new Error("falhou");

        await undoImport(deps(utx), { id: a }, old.value.batchId);
        expect(await utx.select().from(watchEvents)).toHaveLength(2);
        expect(await progressDates(utx)).toEqual(["2022-05-10"]);
        expect(await utx.select().from(userTitles)).toHaveLength(1);

        await undoImport(deps(utx), { id: a }, next.value.batchId);
        expect(await utx.select().from(watchEvents)).toHaveLength(0);
        expect(await utx.select().from(userEpisodeProgress)).toHaveLength(0);
        expect(await utx.select().from(userTitles)).toHaveLength(0);
      });
    });
  });

  it("desfazer duas importações fora de ordem não deixa data sem registro", async () => {
    await inRollback(async (tx) => {
      const a = await createUser(tx, { full_name: "Pessoa A" });
      const c = await catalog(tx);
      await asUser(tx, a, async (utx) => {
        await utx.insert(watchEvents).values({
          userId: a,
          titleId: c.seriesId,
          episodeId: c.ep[0],
          watchedAt: new Date("2019-01-01T12:00:00Z"),
          watchedAtPrecision: "day",
          source: "live",
        });
        await utx.insert(userEpisodeProgress).values({
          userId: a,
          titleId: c.seriesId,
          episodeId: c.ep[0],
          watchedAt: new Date("2019-01-01T12:00:00Z"),
        });
        const one = episode(c.seriesId, 1, null);
        const later = {
          watchedAt: "2023-01-01T12:00:00.000Z",
          precision: "day" as const,
        };
        const b = await commitImport(
          deps(utx),
          { id: a },
          params([{ ...one, extraWatches: [] }]),
        );
        const d = await commitImport(
          deps(utx),
          { id: a },
          params([{ ...one, extraWatches: [later] }]),
        );
        if (!b.ok || !d.ok) throw new Error("falhou");
        await undoImport(deps(utx), { id: a }, b.value.batchId);
        await undoImport(deps(utx), { id: a }, d.value.batchId);
        expect(await progressDates(utx)).toEqual(["2019-01-01"]);
      });
    });
  });

  it("a pendência guarda as repetições", async () => {
    await inRollback(async (tx) => {
      const a = await createUser(tx, { full_name: "Pessoa A" });
      const c = await catalog(tx);
      await asUser(tx, a, async (utx) => {
        const split = splitEntries([
          {
            item: {
              kind: "movie",
              imdb: null,
              tvdb: null,
              title: "Filme",
              year: 2010,
              releaseYear: null,
              watched: true,
              watchlist: false,
              watchedAt: null,
              precision: "unknown",
              halfStars: null,
              extraWatches: [{ watchedAt: null, precision: "unknown" }],
            },
            match: {
              status: "unmatched",
              kind: "movie",
              reason: "no_match",
              candidates: [],
              preselected: null,
            },
          },
        ]);
        if (!split.ok) throw new Error("falhou");
        const done = await commitImport(
          deps(utx),
          { id: a },
          {
            ...params([]),
            pending: split.value.pending,
          },
        );
        if (!done.ok) throw new Error("falhou");
        const [row] = await createImportRepository(utx).listPending(
          a,
          done.value.batchId,
          "pending",
        );
        const resolved = resolvedFromPending(row, {
          mediaType: "movie",
          externalId: "2",
        });
        const confirmed = await commitImport(
          deps(utx),
          { id: a },
          {
            ...params(
              [{ ...resolved, titleId: c.movieId }],
              done.value.batchId,
            ),
            recordPending: false,
          },
        );
        expect(confirmed.ok).toBe(true);
        expect(await utx.select().from(watchEvents)).toHaveLength(2);
      });
    });
  });
});

describe("importação: série de origem na pendência (#582)", () => {
  it("grava e devolve o id da série do arquivo", async () => {
    await inRollback(async (tx) => {
      const a = await createUser(tx, { full_name: "Pessoa A" });
      await asUser(tx, a, async (utx) => {
        const split = splitEntries([
          {
            item: {
              kind: "series",
              tvdb: 100,
              title: "Série",
              state: "paused",
            },
            match: {
              status: "unmatched",
              kind: "series",
              reason: "no_match",
              candidates: [],
              preselected: null,
            },
          },
        ]);
        if (!split.ok) throw new Error("falhou");
        const repo = createImportRepository(utx);
        const batchId = await repo.createBatch(a, "tvtime", "tvtime_gdpr");
        await repo.insertPending(a, batchId, split.value.pending);
        const [row] = await repo.listPending(a, batchId, "pending");
        expect(await repo.listPendingBatchIds(a)).toEqual([batchId]);
        expect(row.seriesTvdb).toBe(100);
        expect(await repo.findPending(a, row.id)).toMatchObject({
          seriesTvdb: 100,
        });
      });
      const b = await createUser(tx, { full_name: "Pessoa B" });
      await asUser(tx, b, async (utx) => {
        const repo = createImportRepository(utx);
        expect(await repo.listPendingBatchIds(a)).toEqual([]);
      });
    });
  });
});
