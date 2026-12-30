import { eq, sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import type { Tx } from "./client";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";
import {
  importBatches,
  importJobChunks,
  importJobs,
  notifications,
  titles,
} from "./schema";
import {
  addImportChunk,
  cancelImportJob,
  commitImportChunk,
  completeImportJob,
  sealImportJob,
  startImportJob,
  type QueueDeps,
} from "@/domain/import/queue";
import { createImportJobRepository } from "./import-job-repository";
import { createImportRepository } from "./import-repository";
import { createLibraryRepository } from "./library-repository";

// Exercita a migration 0110: fila da importação em segundo plano (#580), a
// lista de envios parados e o aviso de conclusão.
afterAll(closeTestDb);

const UNIQUE_VIOLATION = "23505";
const RLS_VIOLATION = "42501";

function pgError(code: string) {
  return expect.objectContaining({
    cause: expect.objectContaining({ code }),
  });
}

async function job(
  tx: Tx,
  userId: string,
  values: Partial<typeof importJobs.$inferInsert> = {},
  batchStatus = "applying",
) {
  return asUser(tx, userId, async (utx) => {
    const [batch] = await utx
      .insert(importBatches)
      .values({
        userId,
        source: "tvtime",
        fileFormat: "tvtime_gdpr",
        status: batchStatus,
      })
      .returning({ id: importBatches.id });
    await utx
      .insert(importJobs)
      .values({ batchId: batch.id, userId, totalItems: 2, ...values });
    await utx
      .insert(importJobChunks)
      .values({ batchId: batch.id, userId, position: 0, entries: [] });
    return batch.id;
  });
}

async function stalled(tx: Tx) {
  return tx.transaction(async (sp) => {
    await sp.execute(
      sql`grant flomo_app to current_user with inherit false, set true`,
    );
    await sp.execute(sql`set local role flomo_app`);
    const rows = await sp.execute<{ batch_id: string; user_id: string }>(
      sql`select * from app.import_jobs_stalled(20)`,
    );
    await sp.execute(sql`reset role`);
    return rows.map((r) => r.batch_id);
  });
}

describe("fila da importação", () => {
  it("cada pessoa só vê e grava o próprio envio", () =>
    inRollback(async (tx) => {
      const owner = await createUser(tx);
      const other = await createUser(tx);
      const batchId = await job(tx, owner);
      await asUser(tx, other, async (utx) => {
        expect(await utx.select().from(importJobs)).toEqual([]);
        expect(await utx.select().from(importJobChunks)).toEqual([]);
        await expect(
          utx.transaction((sp) =>
            sp
              .insert(importJobChunks)
              .values({ batchId, userId: owner, position: 1, entries: [] }),
          ),
        ).rejects.toEqual(pgError(RLS_VIOLATION));
      });
    }));

  it("aceita um envio em andamento por pessoa", () =>
    inRollback(async (tx) => {
      const owner = await createUser(tx);
      await job(tx, owner, { status: "queued" });
      await expect(tx.transaction((sp) => job(sp, owner))).rejects.toEqual(
        pgError(UNIQUE_VIOLATION),
      );
    }));

  it("lista só o envio na fila e sem ninguém gravando", () =>
    inRollback(async (tx) => {
      const free = await job(tx, await createUser(tx), { status: "queued" });
      const busy = await job(tx, await createUser(tx), {
        status: "queued",
        leaseUntil: new Date(Date.now() + 60_000),
      });
      const uploading = await job(tx, await createUser(tx));
      const found = await stalled(tx);
      expect(found).toContain(free);
      expect(found).not.toContain(busy);
      expect(found).not.toContain(uploading);
    }));

  it("encerra o envio abandonado e apaga os itens guardados", () =>
    inRollback(async (tx) => {
      const owner = await createUser(tx);
      const old = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);
      const batchId = await job(tx, owner, { updatedAt: old });
      expect(await stalled(tx)).not.toContain(batchId);
      const [row] = await tx
        .select()
        .from(importJobs)
        .where(eq(importJobs.batchId, batchId));
      expect(row).toMatchObject({ status: "failed", errorCode: "EXPIRED" });
      const chunks = await tx
        .select()
        .from(importJobChunks)
        .where(eq(importJobChunks.batchId, batchId));
      expect(chunks).toEqual([]);
      const [batch] = await tx
        .select()
        .from(importBatches)
        .where(eq(importBatches.id, batchId));
      expect(batch.status).toBe("failed");
    }));

  it("avisa uma vez, só de lote próprio e concluído", () =>
    inRollback(async (tx) => {
      const owner = await createUser(tx);
      const other = await createUser(tx);
      const done = await job(tx, owner, { status: "done" }, "applied");
      const open = await job(tx, owner, { status: "queued" });
      const notify = (user: string, batchId: string) =>
        asUser(tx, user, (utx) =>
          utx.execute(
            sql`select app.notification_import_done(${batchId}::uuid)`,
          ),
        );
      await notify(other, done);
      await notify(owner, open);
      await notify(owner, done);
      await notify(owner, done);
      const rows = await tx.select().from(notifications);
      expect(
        rows.filter((n) => n.userId === owner || n.userId === other),
      ).toEqual([
        expect.objectContaining({
          userId: owner,
          type: "import_done",
          targetType: "import",
          targetId: done,
        }),
      ]);
    }));
});

describe("gravação em segundo plano", () => {
  const movieEntry = (titleId: string) => ({
    kind: "movie" as const,
    ref: { mediaType: "movie" as const, externalId: "1" },
    watched: true,
    watchlist: false,
    watchedAt: null,
    precision: "unknown" as const,
    halfStars: null,
    rawTitle: "Filme",
    year: 2000,
    titleId,
  });

  it("grava cada parte uma vez, conclui o lote e avisa", () =>
    inRollback(async (tx) => {
      const owner = await createUser(tx);
      const user = { id: owner };
      const [movie] = await tx
        .insert(titles)
        .values({ mediaType: "movie", originalTitle: "Filme" })
        .returning({ id: titles.id });
      const run = <T>(fn: (deps: QueueDeps) => Promise<T>) =>
        asUser(tx, owner, (utx) =>
          fn({
            imports: createImportRepository(utx),
            library: createLibraryRepository(utx),
            jobs: createImportJobRepository(utx),
            now: () => new Date(),
          }),
        );
      const params = {
        source: "tvtime" as const,
        fileFormat: "tvtime_gdpr",
        total: 1,
      };

      const started = await run((d) => startImportJob(d, user, params));
      if (!started.ok) throw new Error(started.error.code);
      const { batchId } = started.value;
      expect(await run((d) => startImportJob(d, user, params))).toMatchObject({
        ok: false,
        error: { code: "IMPORT_IN_PROGRESS" },
      });
      expect(await run((d) => sealImportJob(d, user, batchId))).toMatchObject({
        ok: false,
        error: { code: "INVALID_INPUT" },
      });

      const part = { batchId, position: 0, entries: [{}] };
      await run((d) => addImportChunk(d, user, part));
      await run((d) => addImportChunk(d, user, part));
      expect((await run((d) => sealImportJob(d, user, batchId))).ok).toBe(true);

      const chunk = {
        batchId,
        position: 0,
        items: 1,
        source: "tvtime" as const,
        fileFormat: "tvtime_gdpr",
        prepared: [movieEntry(movie.id)],
        pending: [],
        skipped: 0,
      };
      expect((await run((d) => commitImportChunk(d, user, chunk))).ok).toBe(
        true,
      );
      // Outra execução com a mesma parte não grava de novo.
      expect((await run((d) => commitImportChunk(d, user, chunk))).ok).toBe(
        true,
      );
      expect((await run((d) => completeImportJob(d, user, batchId))).ok).toBe(
        true,
      );

      const [batch] = await tx
        .select()
        .from(importBatches)
        .where(eq(importBatches.id, batchId));
      expect(batch).toMatchObject({ status: "applied", importedCount: 1 });
      const [row] = await tx
        .select()
        .from(importJobs)
        .where(eq(importJobs.batchId, batchId));
      expect(row).toMatchObject({ status: "done", doneItems: 1 });
      const sent = await tx
        .select()
        .from(notifications)
        .where(eq(notifications.userId, owner));
      expect(sent).toHaveLength(1);
    }));

  it("cancelar encerra o envio e libera o próximo", () =>
    inRollback(async (tx) => {
      const owner = await createUser(tx);
      const batchId = await job(tx, owner, { status: "queued" });
      await asUser(tx, owner, (utx) =>
        cancelImportJob(
          {
            imports: createImportRepository(utx),
            library: createLibraryRepository(utx),
            jobs: createImportJobRepository(utx),
            now: () => new Date(),
          },
          { id: owner },
          batchId,
        ),
      );
      const [row] = await tx
        .select()
        .from(importJobs)
        .where(eq(importJobs.batchId, batchId));
      expect(row).toMatchObject({ status: "failed", errorCode: "CANCELLED" });
      await expect(job(tx, owner)).resolves.toBeTruthy();
    }));

  it("segura o lote até a hora de tentar de novo", () =>
    inRollback(async (tx) => {
      const owner = await createUser(tx);
      const batchId = await job(tx, owner, { status: "queued" });
      await asUser(tx, owner, async (utx) => {
        const jobs = createImportJobRepository(utx);
        const now = new Date();
        const later = new Date(now.getTime() + 60_000);
        expect(await jobs.claim(owner, batchId, now, later)).toBe(true);
        expect(await jobs.claim(owner, batchId, now, later)).toBe(false);
        expect(await jobs.release(owner, batchId, later)).toBe(1);
        expect(await jobs.claim(owner, batchId, now, later)).toBe(false);
        expect(await jobs.release(owner, batchId, null)).toBe(1);
        expect(await jobs.claim(owner, batchId, now, later)).toBe(true);
      });
    }));
});
