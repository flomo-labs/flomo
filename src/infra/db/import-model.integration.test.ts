import { eq } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import type { Tx } from "./client";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";
import {
  episodes,
  importBatches,
  importUnmatched,
  seasons,
  titles,
  userEpisodeProgress,
  userTitles,
  watchEvents,
} from "./schema";

// Exercita a migration 0046: lotes de importação, pendências e a chave de
// origem única por usuário em `watch_events` (#221).
afterAll(closeTestDb);

const UNIQUE_VIOLATION = "23505";
const CHECK_VIOLATION = "23514";

function pgError(code: string) {
  return expect.objectContaining({
    cause: expect.objectContaining({ code }),
  });
}

async function movie(tx: Tx) {
  const [row] = await tx
    .insert(titles)
    .values({ mediaType: "movie", originalTitle: "Filme de Teste" })
    .returning({ id: titles.id });
  return row.id;
}

async function batch(tx: Tx, userId: string) {
  const [row] = await tx
    .insert(importBatches)
    .values({ userId, source: "tvtime", fileFormat: "tvtime_gdpr" })
    .returning({ id: importBatches.id });
  return row.id;
}

describe("importação: modelo de dados (0046)", () => {
  it("a chave de origem é única por usuário, mas não entre usuários", async () => {
    await inRollback(async (tx) => {
      const a = await createUser(tx, { full_name: "Pessoa A" });
      const b = await createUser(tx, { full_name: "Pessoa B" });
      const titleId = await movie(tx);
      const row = (userId: string, batchId: string) => ({
        userId,
        titleId,
        watchedAtPrecision: "unknown",
        source: "import_tvtime",
        importBatchId: batchId,
        externalRef: "tvtime:movie:1",
      });
      const batchA = await asUser(tx, a, (utx) => batch(utx, a));
      await asUser(tx, a, (utx) =>
        utx.insert(watchEvents).values(row(a, batchA)),
      );
      await expect(
        asUser(tx, a, (utx) =>
          utx.transaction((sp) =>
            sp.insert(watchEvents).values(row(a, batchA)),
          ),
        ),
      ).rejects.toEqual(pgError(UNIQUE_VIOLATION));
      const batchB = await asUser(tx, b, (utx) => batch(utx, b));
      await asUser(tx, b, (utx) =>
        utx.insert(watchEvents).values(row(b, batchB)),
      );
    });
  });

  it("registros sem chave de origem podem repetir (rever)", async () => {
    await inRollback(async (tx) => {
      const a = await createUser(tx, { full_name: "Pessoa A" });
      const titleId = await movie(tx);
      const row = {
        userId: a,
        titleId,
        watchedAtPrecision: "unknown",
        source: "live",
      };
      await asUser(tx, a, (utx) => utx.insert(watchEvents).values([row, row]));
    });
  });

  it("aceita as origens do Suite TV e do Bingers e recusa outras (0049)", async () => {
    await inRollback(async (tx) => {
      const a = await createUser(tx, { full_name: "Pessoa A" });
      const titleId = await movie(tx);
      for (const name of ["suitetv", "bingers"]) {
        const batchId = await asUser(tx, a, async (utx) => {
          const [row] = await utx
            .insert(importBatches)
            .values({ userId: a, source: name, fileFormat: name })
            .returning({ id: importBatches.id });
          return row.id;
        });
        await asUser(tx, a, (utx) =>
          utx.insert(watchEvents).values({
            userId: a,
            titleId,
            watchedAtPrecision: "unknown",
            source: `import_${name}`,
            importBatchId: batchId,
            externalRef: `${name}:mv:1`,
          }),
        );
      }
      await expect(
        asUser(tx, a, (utx) =>
          utx.transaction((sp) =>
            sp
              .insert(importBatches)
              .values({ userId: a, source: "outra", fileFormat: "x" }),
          ),
        ),
      ).rejects.toEqual(pgError(CHECK_VIOLATION));
    });
  });

  it("cada pessoa só vê os próprios lotes e pendências", async () => {
    await inRollback(async (tx) => {
      const a = await createUser(tx, { full_name: "Pessoa A" });
      const b = await createUser(tx, { full_name: "Pessoa B" });
      const batchA = await asUser(tx, a, async (utx) => {
        const id = await batch(utx, a);
        await utx.insert(importUnmatched).values({
          userId: a,
          batchId: id,
          kind: "movie",
          rawTitle: "Filme sem par",
          reason: "no_match",
        });
        return id;
      });
      const seenByB = await asUser(tx, b, async (utx) => ({
        batches: await utx.select().from(importBatches),
        unmatched: await utx.select().from(importUnmatched),
      }));
      expect(seenByB.batches).toHaveLength(0);
      expect(seenByB.unmatched).toHaveLength(0);
      const seenByA = await asUser(tx, a, (utx) =>
        utx.select().from(importBatches).where(eq(importBatches.id, batchA)),
      );
      expect(seenByA).toHaveLength(1);
    });
  });

  it("a pendência guarda data, nota e candidatos e o banco recusa dados incoerentes (0047)", async () => {
    await inRollback(async (tx) => {
      const a = await createUser(tx, { full_name: "Pessoa A" });
      const base = (batchId: string, extra: Record<string, unknown>) => ({
        userId: a,
        batchId,
        kind: "movie" as const,
        rawTitle: "Filme sem par",
        reason: "ambiguous" as const,
        ...extra,
      });
      await asUser(tx, a, async (utx) => {
        const batchId = await batch(utx, a);
        const [row] = await utx
          .insert(importUnmatched)
          .values(
            base(batchId, {
              watchedAt: new Date("2020-05-01T12:00:00Z"),
              watchedAtPrecision: "day",
              ratingHalfStars: 7,
              watched: true,
              candidates: [{ provider: "tmdb", id: 1 }],
              preselected: { provider: "tmdb", id: 1 },
              extraWatches: [{ watchedAt: null, precision: "unknown" }],
            }),
          )
          .returning();
        expect(row.ratingHalfStars).toBe(7);
        expect(row.candidates).toEqual([{ provider: "tmdb", id: 1 }]);
        expect(row.extraWatches).toEqual([
          { watchedAt: null, precision: "unknown" },
        ]);
        const bad = (extra: Record<string, unknown>) =>
          expect(
            utx.transaction((sp) =>
              sp.insert(importUnmatched).values(base(batchId, extra)),
            ),
          ).rejects.toEqual(pgError(CHECK_VIOLATION));
        await bad({ watchedAtPrecision: "unknown", watchedAt: new Date() });
        await bad({ watchedAtPrecision: "day" });
        await bad({ ratingHalfStars: 11 });
        await bad({ seriesState: "watched" });
        await bad({ candidates: { provider: "tmdb" } });
        await bad({ extraWatches: { watchedAt: null } });
      });
    });
  });

  it("desfazer o lote apaga só o que ele criou", async () => {
    await inRollback(async (tx) => {
      const a = await createUser(tx, { full_name: "Pessoa A" });
      const titleId = await movie(tx);
      await asUser(tx, a, async (utx) => {
        const id = await batch(utx, a);
        await utx.insert(watchEvents).values([
          {
            userId: a,
            titleId,
            watchedAtPrecision: "unknown",
            source: "live",
          },
          {
            userId: a,
            titleId,
            watchedAtPrecision: "unknown",
            source: "import_tvtime",
            importBatchId: id,
            externalRef: "tvtime:movie:2",
          },
        ]);
        await utx.delete(watchEvents).where(eq(watchEvents.importBatchId, id));
        const left = await utx.select().from(watchEvents);
        expect(left).toHaveLength(1);
        expect(left[0].source).toBe("live");
      });
    });
  });

  it("desfazer apaga também biblioteca e progresso criados pelo lote", async () => {
    await inRollback(async (tx) => {
      const a = await createUser(tx, { full_name: "Pessoa A" });
      const [series] = await tx
        .insert(titles)
        .values({ mediaType: "tv", originalTitle: "Série de Teste" })
        .returning({ id: titles.id });
      const [season] = await tx
        .insert(seasons)
        .values({ titleId: series.id, seasonNumber: 1 })
        .returning({ id: seasons.id });
      const [ep1, ep2] = await tx
        .insert(episodes)
        .values([
          { seasonId: season.id, episodeNumber: 1 },
          { seasonId: season.id, episodeNumber: 2 },
        ])
        .returning({ id: episodes.id });
      await asUser(tx, a, async (utx) => {
        const id = await batch(utx, a);
        await utx.insert(userTitles).values({
          userId: a,
          titleId: series.id,
          status: "watching",
          importBatchId: id,
        });
        await utx.insert(userEpisodeProgress).values([
          { userId: a, episodeId: ep1.id, titleId: series.id },
          {
            userId: a,
            episodeId: ep2.id,
            titleId: series.id,
            importBatchId: id,
          },
        ]);
        await utx
          .delete(userEpisodeProgress)
          .where(eq(userEpisodeProgress.importBatchId, id));
        await utx.delete(userTitles).where(eq(userTitles.importBatchId, id));
        expect(await utx.select().from(userEpisodeProgress)).toHaveLength(1);
        expect(await utx.select().from(userTitles)).toHaveLength(0);
      });
    });
  });

  it("lote só é desfeito com a data do desfazer", async () => {
    await inRollback(async (tx) => {
      const a = await createUser(tx, { full_name: "Pessoa A" });
      const id = await asUser(tx, a, (utx) => batch(utx, a));
      await expect(
        asUser(tx, a, (utx) =>
          utx.transaction((sp) =>
            sp
              .update(importBatches)
              .set({ status: "undone" })
              .where(eq(importBatches.id, id)),
          ),
        ),
      ).rejects.toEqual(pgError(CHECK_VIOLATION));
      await asUser(tx, a, (utx) =>
        utx
          .update(importBatches)
          .set({ status: "undone", undoneAt: new Date() })
          .where(eq(importBatches.id, id)),
      );
    });
  });
});
