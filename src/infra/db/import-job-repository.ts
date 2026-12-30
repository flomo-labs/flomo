import { and, asc, desc, eq, inArray, isNull, lt, or, sql } from "drizzle-orm";
import type { ImportJobRepository, ImportJobRow } from "@/domain/import/ports";
import type { ImportJobStatus } from "@/domain/import/values";
import { getDb, type Tx } from "./client";
import { importBatches, importJobChunks, importJobs } from "./schema";

const toJob = (row: typeof importJobs.$inferSelect): ImportJobRow => ({
  batchId: row.batchId,
  status: row.status as ImportJobStatus,
  totalItems: row.totalItems,
  doneItems: row.doneItems,
  attempts: row.attempts,
  errorCode: row.errorCode,
  leaseUntil: row.leaseUntil,
  updatedAt: row.updatedAt,
});

export function createImportJobRepository(tx: Tx): ImportJobRepository {
  const own = (userId: string, batchId: string) =>
    and(eq(importJobs.batchId, batchId), eq(importJobs.userId, userId));
  const ownChunks = (userId: string, batchId: string) =>
    and(
      eq(importJobChunks.batchId, batchId),
      eq(importJobChunks.userId, userId),
    );
  return {
    async createJob(userId, batchId, total) {
      await tx
        .insert(importJobs)
        .values({ userId, batchId, totalItems: total });
    },

    async findActiveJob(userId) {
      const [row] = await tx
        .select()
        .from(importJobs)
        .where(
          and(
            eq(importJobs.userId, userId),
            inArray(importJobs.status, ["uploading", "queued"]),
          ),
        );
      return row ? toJob(row) : null;
    },

    async latestJob(userId) {
      const [row] = await tx
        .select()
        .from(importJobs)
        .where(eq(importJobs.userId, userId))
        .orderBy(desc(importJobs.createdAt))
        .limit(1);
      return row ? toJob(row) : null;
    },

    async lockJob(userId, batchId) {
      const [row] = await tx
        .select()
        .from(importJobs)
        .where(own(userId, batchId))
        .for("update");
      return row ? toJob(row) : null;
    },

    async addChunk(userId, batchId, position, entries) {
      await tx
        .insert(importJobChunks)
        .values({ userId, batchId, position, entries })
        .onConflictDoNothing();
      await tx
        .update(importJobs)
        .set({ updatedAt: sql`now()` })
        .where(own(userId, batchId));
    },

    async queuedItems(userId, batchId) {
      const [row] = await tx
        .select({
          n: sql<number>`coalesce(sum(jsonb_array_length(${importJobChunks.entries})), 0)::int`,
        })
        .from(importJobChunks)
        .where(ownChunks(userId, batchId));
      return row?.n ?? 0;
    },

    async nextChunk(userId, batchId) {
      const [row] = await tx
        .select({
          position: importJobChunks.position,
          entries: importJobChunks.entries,
        })
        .from(importJobChunks)
        .where(ownChunks(userId, batchId))
        .orderBy(asc(importJobChunks.position))
        .limit(1);
      return row ?? null;
    },

    async completeChunk(userId, batchId, position, items, leaseUntil) {
      await tx
        .delete(importJobChunks)
        .where(
          and(
            ownChunks(userId, batchId),
            eq(importJobChunks.position, position),
          ),
        );
      await tx
        .update(importJobs)
        .set({
          doneItems: sql`least(${importJobs.doneItems} + ${items}, ${importJobs.totalItems})`,
          attempts: 0,
          leaseUntil,
          updatedAt: sql`now()`,
        })
        .where(own(userId, batchId));
    },

    async queueJob(userId, batchId) {
      await tx
        .update(importJobs)
        .set({ status: "queued", updatedAt: sql`now()` })
        .where(own(userId, batchId));
    },

    async closeJob(userId, batchId, status, errorCode) {
      await tx.delete(importJobChunks).where(ownChunks(userId, batchId));
      await tx
        .update(importJobs)
        .set({ status, errorCode, leaseUntil: null, updatedAt: sql`now()` })
        .where(own(userId, batchId));
    },

    async failBatch(userId, batchId) {
      await tx
        .update(importBatches)
        .set({ status: "failed", finishedAt: sql`now()` })
        .where(
          and(
            eq(importBatches.id, batchId),
            eq(importBatches.userId, userId),
            eq(importBatches.status, "applying"),
          ),
        );
    },

    async claim(userId, batchId, now, leaseUntil) {
      const rows = await tx
        .update(importJobs)
        .set({ leaseUntil })
        .where(
          and(
            own(userId, batchId),
            eq(importJobs.status, "queued"),
            or(isNull(importJobs.leaseUntil), lt(importJobs.leaseUntil, now)),
          ),
        )
        .returning({ batchId: importJobs.batchId });
      return rows.length > 0;
    },

    async release(userId, batchId, retryAt) {
      const [row] = await tx
        .update(importJobs)
        .set({
          leaseUntil: retryAt,
          attempts: retryAt
            ? sql`${importJobs.attempts} + 1`
            : sql`${importJobs.attempts}`,
          updatedAt: sql`now()`,
        })
        .where(own(userId, batchId))
        .returning({ attempts: importJobs.attempts });
      return row?.attempts ?? 0;
    },

    async notifyDone(batchId) {
      await tx.execute(
        sql`select app.notification_import_done(${batchId}::uuid)`,
      );
    },
  };
}

// Para a rotina que retoma a fila, que não tem usuário: só o lote e o dono
// (função `security definer` da migration 0110, que também encerra os envios
// abandonados).
export async function listStalledImportJobs(limit: number) {
  const rows = await getDb().execute<{ batch_id: string; user_id: string }>(
    sql`select * from app.import_jobs_stalled(${limit}::int)`,
  );
  return rows.map((r) => ({ batchId: r.batch_id, userId: r.user_id }));
}

// A migration 0110 e o código sobem juntos: por alguns minutos o código pode
// rodar sem as tabelas e a função.
export function isQueueMissing(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current; depth += 1) {
    const code = (current as { code?: unknown }).code;
    if (code === "42P01" || code === "42883") return true;
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}
