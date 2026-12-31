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
  accountPrivacy,
  blocks,
  commentLikes,
  comments,
  follows,
  mutes,
  profiles,
  titles,
  watchEvents,
} from "./schema";

// Exercita a migration 0104 (#800): tabela `mutes` (RLS), app.muted_profiles e
// a pessoa silenciada fora da atividade, das prateleiras e dos amigos do
// título, só para quem silenciou.
afterAll(closeTestDb);

const INSUFFICIENT_PRIVILEGE = "42501";
const CHECK_VIOLATION = "23514";

function pgError(code: string) {
  return expect.objectContaining({
    cause: expect.objectContaining({ code }),
  });
}

async function createProfile(tx: Tx, isPrivate = false) {
  const id = await createUser(tx);
  const handle = `t${id.replaceAll("-", "").slice(0, 12)}`;
  await tx
    .update(profiles)
    .set({ handle, isPrivate })
    .where(sql`id = ${id}`);
  return { id, handle };
}

function mute(tx: Tx, muterId: string, mutedId: string) {
  return asUser(tx, muterId, (u) =>
    u.insert(mutes).values({ muterId, mutedId }),
  );
}

function mutedBy(tx: Tx, userId: string) {
  return asUser(tx, userId, async (u) => {
    const rows = await u.execute(sql`select * from app.muted_profiles()`);
    return rows as unknown as Array<Record<string, unknown>>;
  });
}

describe("mutes: RLS e lista", () => {
  it("só quem silenciou enxerga e desfaz", () =>
    inRollback(async (tx) => {
      const me = await createProfile(tx);
      const other = await createProfile(tx, true);
      await mute(tx, me.id, other.id);

      expect(await mutedBy(tx, me.id)).toMatchObject([
        { profile_id: other.id, handle: other.handle },
      ]);
      expect(await mutedBy(tx, other.id)).toHaveLength(0);
      await asUser(tx, other.id, async (u) => {
        expect(await u.select().from(mutes)).toHaveLength(0);
        await u.delete(mutes);
      });
      expect(await mutedBy(tx, me.id)).toHaveLength(1);
    }));

  it("ninguém silencia em nome de outra pessoa nem a si mesmo", () =>
    inRollback(async (tx) => {
      const me = await createUser(tx);
      const other = await createUser(tx);
      await expect(
        asUser(tx, other, (u) =>
          u.insert(mutes).values({ muterId: me, mutedId: other }),
        ),
      ).rejects.toEqual(pgError(INSUFFICIENT_PRIVILEGE));
      await expect(mute(tx, me, me)).rejects.toEqual(pgError(CHECK_VIOLATION));
    }));

  it("quem bloqueou o usuário não aparece na lista", () =>
    inRollback(async (tx) => {
      const me = await createProfile(tx);
      const other = await createProfile(tx);
      await mute(tx, me.id, other.id);
      await tx.insert(blocks).values({ blockerId: other.id, blockedId: me.id });
      expect(await mutedBy(tx, me.id)).toHaveLength(0);
    }));
});

describe("mutes: atividade dos amigos", () => {
  it("esconde só de quem silenciou, inclusive curtida no comentário dela", () =>
    inRollback(async (tx) => {
      await tx.execute(
        sql`update early_access_features set state = 'all' where key = 'atividade-amigos'`,
      );
      const eu = await createUser(tx);
      const outra = await createUser(tx);
      const silenciada = await createUser(tx);
      const curte = await createUser(tx);
      for (const userId of [eu, outra, silenciada, curte]) {
        await tx
          .insert(accountPrivacy)
          .values({ userId, birthDate: "1990-01-01" });
      }
      for (const [followerId, followeeId] of [
        [eu, silenciada],
        [eu, curte],
        [outra, silenciada],
      ]) {
        await asUser(tx, followerId, (u) =>
          u.insert(follows).values({ followerId, followeeId }),
        );
      }
      const [{ id: titleId }] = await tx
        .insert(titles)
        .values({ mediaType: "movie", originalTitle: "Filme" })
        .returning({ id: titles.id });
      await tx.insert(watchEvents).values({
        userId: silenciada,
        titleId,
        watchedAt: new Date(Date.now() - 3600_000),
        watchedAtPrecision: "exact",
        source: "live",
      });
      const [{ id: commentId }] = await tx
        .insert(comments)
        .values({ userId: silenciada, titleId, body: "oi" })
        .returning({ id: comments.id });
      await tx.insert(commentLikes).values({ userId: curte, commentId });

      const count = (userId: string) =>
        asUser(tx, userId, async (u) => {
          const feed = await u.execute(
            sql`select 1 from app.friend_activity(30)`,
          );
          const shelf = await u.execute(
            sql`select 1 from app.friend_shelf('watched')`,
          );
          const friends = await u.execute(
            sql`select 1 from app.title_friends(${titleId}::uuid)`,
          );
          return [feed.length, shelf.length, friends.length];
        });

      expect(await count(eu)).toEqual([3, 1, 1]);
      await mute(tx, eu, silenciada);
      expect(await count(eu)).toEqual([0, 0, 0]);
      expect(await count(outra)).toEqual([2, 1, 1]);
    }));
});
