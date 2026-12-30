import { sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import type { Tx } from "./client";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";
import { earlyAccessFeatures, earlyAccessMembers } from "./schema";

// Lista do que está em teste para quem chama (#646, migration 0113).
afterAll(closeTestDb);

const keys = (tx: Tx, userId: string) =>
  asUser(tx, userId, async (utx) => {
    const rows = await utx.execute<{ key: string }>(
      sql`select key from app.early_access_features_in_test()`,
    );
    return rows.map((r) => r.key).filter((k) => k.startsWith("emteste-"));
  });

describe("funcionalidades em teste", () => {
  it("só o membro vê, e só o que está em acesso antecipado", () =>
    inRollback(async (tx) => {
      const member = await createUser(tx);
      const outsider = await createUser(tx);
      await tx.insert(earlyAccessFeatures).values([
        { key: "emteste-a", name: "A", state: "early_access" },
        { key: "emteste-b", name: "B", state: "all" },
        { key: "emteste-c", name: "C", state: "off" },
      ]);
      await tx
        .insert(earlyAccessMembers)
        .values({ userId: member, source: "manual" });

      expect(await keys(tx, member)).toEqual(["emteste-a"]);
      expect(await keys(tx, outsider)).toEqual([]);
    }));
});
