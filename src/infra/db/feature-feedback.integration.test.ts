import { sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import type { Tx } from "./client";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";
import {
  earlyAccessFeatures,
  earlyAccessMembers,
  featureFeedback,
  featureUsageEvents,
  userRoles,
} from "./schema";

// Permissões do feedback e dos sinais de uso (#645, migration 0112).
afterAll(closeTestDb);

const KEY = "feedback-teste";

async function setup(tx: Tx) {
  const member = await createUser(tx);
  const other = await createUser(tx);
  const admin = await createUser(tx);
  await tx
    .insert(earlyAccessFeatures)
    .values({ key: KEY, name: "Teste", state: "early_access" });
  await tx.insert(earlyAccessMembers).values([
    { userId: member, source: "manual" },
    { userId: other, source: "manual" },
  ]);
  await tx.insert(userRoles).values({ userId: admin, role: "admin" });
  return { member, other, admin };
}

const card = (userId: string, rating = 5) => ({
  userId,
  featureKey: KEY,
  kind: "card",
  rating,
});

// Uma recusa do banco aborta a transação: o savepoint a isola.
const refused = (tx: Tx, userId: string, work: (utx: Tx) => Promise<unknown>) =>
  expect(
    tx.transaction((sp) => asUser(sp as Tx, userId, work)),
  ).rejects.toThrow();

const summary = (tx: Tx, userId: string) =>
  asUser(tx, userId, async (utx) => {
    const [row] = await utx.execute(
      sql`select * from app.feature_feedback_summary(${KEY})`,
    );
    return row;
  });

describe("feedback do acesso antecipado", () => {
  it("cada pessoa grava, lê e apaga só o próprio, e ninguém edita", () =>
    inRollback(async (tx) => {
      const { member, other, admin } = await setup(tx);
      await asUser(tx, member, (utx) =>
        utx.insert(featureFeedback).values(card(member)),
      );
      await refused(tx, member, (utx) =>
        utx.insert(featureFeedback).values(card(member)),
      );
      await refused(tx, member, (utx) =>
        utx.insert(featureFeedback).values(card(other)),
      );
      await refused(tx, member, (utx) =>
        utx.update(featureFeedback).set({ rating: 1 }),
      );

      const seenBy = (id: string) =>
        asUser(tx, id, (utx) => utx.select().from(featureFeedback));
      expect(await seenBy(member)).toHaveLength(1);
      expect(await seenBy(other)).toHaveLength(0);
      expect(await seenBy(admin)).toHaveLength(1);

      await asUser(tx, other, (utx) => utx.delete(featureFeedback));
      await asUser(tx, admin, (utx) => utx.delete(featureFeedback));
      expect(await seenBy(member)).toHaveLength(1);
      await asUser(tx, member, (utx) => utx.delete(featureFeedback));
      expect(await seenBy(admin)).toHaveLength(0);
    }));

  it("recusa quem não tem a funcionalidade liberada", () =>
    inRollback(async (tx) => {
      await setup(tx);
      const outsider = await createUser(tx);
      await refused(tx, outsider, (utx) =>
        utx.insert(featureFeedback).values(card(outsider)),
      );
      await refused(tx, outsider, (utx) =>
        utx
          .insert(featureUsageEvents)
          .values({ userId: outsider, featureKey: KEY, event: "activated" }),
      );
    }));

  it("resume por pessoa, só para quem administra", () =>
    inRollback(async (tx) => {
      const { member, other, admin } = await setup(tx);
      await asUser(tx, member, async (utx) => {
        await utx.insert(featureUsageEvents).values(
          ["activated", "activated", "completed"].map((event) => ({
            userId: member,
            featureKey: KEY,
            event,
          })),
        );
        await utx
          .insert(featureFeedback)
          .values({ ...card(member, 5), wouldUseWeekly: "yes" });
      });
      await asUser(tx, other, async (utx) => {
        await utx
          .insert(featureUsageEvents)
          .values({ userId: other, featureKey: KEY, event: "activated" });
        await utx
          .insert(featureFeedback)
          .values({ ...card(other, 2), wouldUseWeekly: "no" });
      });

      const row = await summary(tx, admin);
      expect(row).toMatchObject({
        activated: 2,
        completed: 1,
        undone: 0,
        responses: 2,
        respondents: 2,
      });
      expect(Number(row.rating_average)).toBe(3.5);
      expect(Number(row.rating_median)).toBe(3.5);
      expect(Number(row.weekly_yes_percent)).toBe(50);
      expect(Number(row.members)).toBeGreaterThanOrEqual(2);
      await refused(tx, member, (utx) =>
        utx.execute(sql`select * from app.feature_feedback_summary(${KEY})`),
      );
    }));
});
