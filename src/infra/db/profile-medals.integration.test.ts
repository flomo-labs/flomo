import { eq, sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import type { Tx } from "./client";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";
import { blocks, follows, profiles, rewatchTeams } from "./schema";

// Exercita a migration 0099: o registro do time do Rewatch e
// app.profile_medals, visível a quem pode ver a bio.
afterAll(closeTestDb);

const INSUFFICIENT_PRIVILEGE = "42501";

type Medals = { teams: { year: number; team: string }[] };

function record(tx: Tx, user: string, team: string | null) {
  return asUser(tx, user, (utx) =>
    utx.execute(sql`select app.record_rewatch_team(2026, ${team})`),
  );
}

async function teamsSeenBy(tx: Tx, viewer: string, owner: string) {
  const rows = await asUser(tx, viewer, (utx) =>
    utx.execute<Medals>(sql`select * from app.profile_medals(${owner}::uuid)`),
  );
  return [...rows].map((row) => row.teams);
}

describe("app.record_rewatch_team", () => {
  it("vale o último time gravado, e nulo apaga", () =>
    inRollback(async (tx) => {
      const owner = await createUser(tx);
      await record(tx, owner, "maratona");
      await record(tx, owner, "cinema");
      expect(await teamsSeenBy(tx, owner, owner)).toEqual([
        [{ year: 2026, team: "cinema" }],
      ]);
      await record(tx, owner, null);
      expect(await teamsSeenBy(tx, owner, owner)).toEqual([[]]);
    }));

  it("o cliente não acessa a tabela", () =>
    inRollback(async (tx) => {
      const owner = await createUser(tx);
      await expect(
        asUser(tx, owner, (utx) => utx.select().from(rewatchTeams)),
      ).rejects.toMatchObject({ cause: { code: INSUFFICIENT_PRIVILEGE } });
    }));
});

describe("app.profile_medals", () => {
  it("perfil público é visível, menos com bloqueio", () =>
    inRollback(async (tx) => {
      const owner = await createUser(tx);
      const other = await createUser(tx);
      await record(tx, owner, "bis");
      expect(await teamsSeenBy(tx, other, owner)).toHaveLength(1);
      await tx.insert(blocks).values({ blockerId: owner, blockedId: other });
      expect(await teamsSeenBy(tx, other, owner)).toEqual([]);
    }));

  it("perfil privado só para o dono e para quem segue", () =>
    inRollback(async (tx) => {
      const owner = await createUser(tx);
      const other = await createUser(tx);
      await tx
        .update(profiles)
        .set({ isPrivate: true })
        .where(eq(profiles.id, owner));
      expect(await teamsSeenBy(tx, owner, owner)).toHaveLength(1);
      expect(await teamsSeenBy(tx, other, owner)).toEqual([]);
      await tx.insert(follows).values({ followerId: other, followeeId: owner });
      expect(await teamsSeenBy(tx, other, owner)).toEqual([]);
      await tx
        .update(follows)
        .set({ status: "accepted" })
        .where(eq(follows.followerId, other));
      expect(await teamsSeenBy(tx, other, owner)).toHaveLength(1);
    }));
});
