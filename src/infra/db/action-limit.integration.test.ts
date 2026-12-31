import { eq, sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { type Tx } from "./client";
import {
  asUser,
  closeTestDb,
  createUser,
  expectNoAccess,
  inRollback,
} from "./integration-test-utils";
import { actionAttempts, actionLimits } from "./schema";

// Limite por ação (migration 0115, #751): `app.consume_action_limit` conta os
// usos de cada pessoa no banco, valendo entre todas as instâncias.
afterAll(closeTestDb);

const ACTION = "teste";

async function setLimit(tx: Tx, windowSeconds: number, maxCount: number) {
  await tx.delete(actionLimits).where(eq(actionLimits.action, ACTION));
  await tx
    .insert(actionLimits)
    .values({ action: ACTION, windowSeconds, maxCount });
}

async function consume(tx: Tx, userId: string, action = ACTION) {
  const [row] = await asUser(tx, userId, (t) =>
    t.execute<{ ok: boolean }>(
      sql`select app.consume_action_limit(${action}) as ok`,
    ),
  );
  return row.ok;
}

const attemptsOf = (tx: Tx, userId: string) =>
  tx.select().from(actionAttempts).where(eq(actionAttempts.userId, userId));

describe("limite por ação no banco", () => {
  it("aceita até o limite, recusa acima e não registra a recusa", () =>
    inRollback(async (tx) => {
      await setLimit(tx, 3600, 2);
      const me = await createUser(tx);
      expect(await consume(tx, me)).toBe(true);
      expect(await consume(tx, me)).toBe(true);
      expect(await consume(tx, me)).toBe(false);
      expect(await attemptsOf(tx, me)).toHaveLength(2);
    }));

  it("conta cada pessoa em separado", () =>
    inRollback(async (tx) => {
      await setLimit(tx, 3600, 1);
      const me = await createUser(tx);
      const other = await createUser(tx);
      expect(await consume(tx, me)).toBe(true);
      expect(await consume(tx, other)).toBe(true);
      expect(await consume(tx, me)).toBe(false);
    }));

  it("apaga os usos vencidos e volta a aceitar", () =>
    inRollback(async (tx) => {
      await setLimit(tx, 60, 1);
      const me = await createUser(tx);
      await tx.insert(actionAttempts).values({
        userId: me,
        action: ACTION,
        createdAt: new Date(Date.now() - 3_600_000),
      });
      expect(await consume(tx, me)).toBe(true);
      expect(await attemptsOf(tx, me)).toHaveLength(1);
    }));

  it("sem limite configurado aceita e não grava nada", () =>
    inRollback(async (tx) => {
      const me = await createUser(tx);
      expect(await consume(tx, me, "sem-configuracao")).toBe(true);
      expect(await attemptsOf(tx, me)).toHaveLength(0);
    }));

  it("o cliente não lê nem grava as tabelas", () =>
    inRollback(async (tx) => {
      const me = await createUser(tx);
      await expectNoAccess(() =>
        asUser(tx, me, (t) => t.select().from(actionLimits)),
      );
      await expectNoAccess(() =>
        asUser(tx, me, (t) => t.delete(actionAttempts).returning()),
      );
    }));
});
