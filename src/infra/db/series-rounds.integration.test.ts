import { sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import type { Tx } from "./client";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";
import { seriesRounds, titles } from "./schema";

// Exercita a migration 0117 (#91): tabela `series_rounds` (RLS, grants e
// CHECKs).
afterAll(closeTestDb);

const INSUFFICIENT_PRIVILEGE = "42501";
const CHECK_VIOLATION = "23514";
const UNIQUE_VIOLATION = "23505";

function pgError(code: string) {
  return expect.objectContaining({
    cause: expect.objectContaining({ code }),
  });
}

async function round(tx: Tx, userId: string) {
  const [series] = await tx
    .insert(titles)
    .values({ mediaType: "tv", originalTitle: "Série de teste" })
    .returning({ id: titles.id });
  return { userId, titleId: series.id, number: 2 };
}

describe("series_rounds", () => {
  it("só o próprio usuário lê e apaga as rodadas", () =>
    inRollback(async (tx) => {
      const me = await createUser(tx);
      const other = await createUser(tx);
      const row = await round(tx, me);
      await asUser(tx, me, (u) => u.insert(seriesRounds).values(row));

      await asUser(tx, other, async (u) => {
        expect(await u.select().from(seriesRounds)).toHaveLength(0);
        await u.delete(seriesRounds);
      });
      await asUser(tx, me, async (u) => {
        expect(await u.select().from(seriesRounds)).toHaveLength(1);
        await u.delete(seriesRounds);
        expect(await u.select().from(seriesRounds)).toHaveLength(0);
      });
    }));

  it("recusa gravar em nome de outra pessoa", () =>
    inRollback(async (tx) => {
      const me = await createUser(tx);
      const other = await createUser(tx);
      const row = await round(tx, me);
      await expect(
        asUser(tx, other, (u) => u.insert(seriesRounds).values(row)),
      ).rejects.toEqual(pgError(INSUFFICIENT_PRIVILEGE));
    }));

  it("recusa alterar uma rodada", () =>
    inRollback(async (tx) => {
      const me = await createUser(tx);
      const row = await round(tx, me);
      await asUser(tx, me, (u) => u.insert(seriesRounds).values(row));
      await expect(
        asUser(tx, me, (u) =>
          u
            .update(seriesRounds)
            .set({ number: 3 })
            .where(sql`true`),
        ),
      ).rejects.toEqual(pgError(INSUFFICIENT_PRIVILEGE));
    }));

  it("recusa a rodada 1", () =>
    inRollback(async (tx) => {
      const me = await createUser(tx);
      const row = await round(tx, me);
      await expect(
        asUser(tx, me, (u) =>
          u.insert(seriesRounds).values({ ...row, number: 1 }),
        ),
      ).rejects.toEqual(pgError(CHECK_VIOLATION));
    }));

  it("recusa a mesma rodada duas vezes", () =>
    inRollback(async (tx) => {
      const me = await createUser(tx);
      const row = await round(tx, me);
      await asUser(tx, me, (u) => u.insert(seriesRounds).values(row));
      await expect(
        asUser(tx, me, (u) => u.insert(seriesRounds).values(row)),
      ).rejects.toEqual(pgError(UNIQUE_VIOLATION));
    }));
});
