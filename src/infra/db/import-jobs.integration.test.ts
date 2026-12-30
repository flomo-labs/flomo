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
} from "./schema";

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
