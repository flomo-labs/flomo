import { eq } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import type { Tx } from "./client";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";
import { importBatches, importUnmatched, titles, watchEvents } from "./schema";

// Exercita a migration 0046: lotes de importação, pendências e a chave de
// origem única por usuário em `watch_events` (#221).
afterAll(closeTestDb);

const UNIQUE_VIOLATION = "23505";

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
});
