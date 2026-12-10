import { eq, sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import type { Tx } from "./client";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";
import { accountPrivacy, blocks, follows, profiles } from "./schema";

// Exercita a migration 0063 (#759): `app.library_access`, que diz o que a
// pessoa logada pode ver da biblioteca de outra (perfil, seguidor, bloqueio,
// idade e interruptores).
afterAll(closeTestDb);

async function person(tx: Tx, isPrivate = false) {
  const id = await createUser(tx, { full_name: "Pessoa de Teste" });
  await tx
    .update(profiles)
    .set({ handle: `t${id.replaceAll("-", "").slice(0, 12)}`, isPrivate })
    .where(eq(profiles.id, id));
  return id;
}

function anos(n: number) {
  const d = new Date();
  d.setUTCFullYear(d.getUTCFullYear() - n);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

async function settings(
  tx: Tx,
  owner: string,
  values: Partial<typeof accountPrivacy.$inferInsert>,
) {
  await tx.insert(accountPrivacy).values({ userId: owner, ...values });
}

async function follow(
  tx: Tx,
  follower: string,
  followee: string,
  accepted = true,
) {
  await tx
    .insert(follows)
    .values({ followerId: follower, followeeId: followee });
  if (accepted) {
    await tx
      .update(follows)
      .set({ status: "accepted" })
      .where(eq(follows.followerId, follower));
  }
}

async function access(tx: Tx, viewer: string, owner: string) {
  const rows = await asUser(tx, viewer, (u) =>
    u.execute(sql`select * from app.library_access(${owner}::uuid)`),
  );
  expect(rows).toHaveLength(1);
  const row = rows[0] as { can_view: boolean; show_ratings: boolean };
  return [row.can_view, row.show_ratings];
}

describe("acesso à biblioteca de outra pessoa", () => {
  it("o dono sempre vê a própria biblioteca e as notas", () =>
    inRollback(async (tx) => {
      const a = await person(tx);
      // Sem data de nascimento e sem interruptor: fechada para os outros.
      expect(await access(tx, a, a)).toEqual([true, true]);
    }));

  it("perfil público de adulto: aberta a quem entrou, notas desligadas", () =>
    inRollback(async (tx) => {
      const owner = await person(tx);
      const viewer = await person(tx);
      await settings(tx, owner, { birthDate: anos(30) });
      expect(await access(tx, viewer, owner)).toEqual([true, false]);
    }));

  it("menor de 18 anos e quem não informou a data começam fechados", () =>
    inRollback(async (tx) => {
      const minor = await person(tx);
      const undated = await person(tx);
      const viewer = await person(tx);
      await settings(tx, minor, { birthDate: anos(17) });
      expect(await access(tx, viewer, minor)).toEqual([false, false]);
      expect(await access(tx, viewer, undated)).toEqual([false, false]);
    }));

  it("o interruptor gravado vale mais que o padrão, nos dois sentidos", () =>
    inRollback(async (tx) => {
      const minorOpen = await person(tx);
      const adultClosed = await person(tx);
      const viewer = await person(tx);
      await settings(tx, minorOpen, { birthDate: anos(15), libraryOpen: true });
      await settings(tx, adultClosed, {
        birthDate: anos(40),
        libraryOpen: false,
        libraryShowRatings: true,
      });
      expect(await access(tx, viewer, minorOpen)).toEqual([true, false]);
      expect(await access(tx, viewer, adultClosed)).toEqual([false, false]);
    }));

  it("as notas só aparecem com o interruptor de notas ligado", () =>
    inRollback(async (tx) => {
      const owner = await person(tx);
      const viewer = await person(tx);
      await settings(tx, owner, {
        birthDate: anos(30),
        libraryShowRatings: true,
      });
      expect(await access(tx, viewer, owner)).toEqual([true, true]);
    }));

  it("perfil privado: só quem segue com vínculo aceito", () =>
    inRollback(async (tx) => {
      const owner = await person(tx, true);
      const accepted = await person(tx);
      const pending = await person(tx);
      const stranger = await person(tx);
      await settings(tx, owner, { birthDate: anos(30) });
      await follow(tx, accepted, owner);
      await follow(tx, pending, owner, false);
      expect(await access(tx, accepted, owner)).toEqual([true, false]);
      expect(await access(tx, pending, owner)).toEqual([false, false]);
      expect(await access(tx, stranger, owner)).toEqual([false, false]);
    }));

  it("perfil privado com a biblioteca fechada continua fechado para quem segue", () =>
    inRollback(async (tx) => {
      const owner = await person(tx, true);
      const accepted = await person(tx);
      await settings(tx, owner, { birthDate: anos(30), libraryOpen: false });
      await follow(tx, accepted, owner);
      expect(await access(tx, accepted, owner)).toEqual([false, false]);
    }));

  it("bloqueio em qualquer sentido fecha, mesmo em perfil público", () =>
    inRollback(async (tx) => {
      const owner = await person(tx);
      const blockedByOwner = await person(tx);
      const blockerOfOwner = await person(tx);
      await settings(tx, owner, { birthDate: anos(30) });
      await tx.insert(blocks).values([
        { blockerId: owner, blockedId: blockedByOwner },
        { blockerId: blockerOfOwner, blockedId: owner },
      ]);
      expect(await access(tx, blockedByOwner, owner)).toEqual([false, false]);
      expect(await access(tx, blockerOfOwner, owner)).toEqual([false, false]);
    }));

  it("pessoa inexistente e visitante sem login recebem tudo falso", () =>
    inRollback(async (tx) => {
      const viewer = await person(tx);
      const ghost = "00000000-0000-4000-8000-000000000000";
      expect(await access(tx, viewer, ghost)).toEqual([false, false]);
      const rows = await tx.execute(
        sql`select * from app.library_access(${viewer}::uuid)`,
      );
      expect(rows[0]).toEqual({ can_view: false, show_ratings: false });
    }));

  it("a função não é chamável por anon nem por public", () =>
    inRollback(async (tx) => {
      const viewer = await person(tx);
      await expect(
        tx.transaction(async (t) => {
          await t.execute(sql`set local role anon`);
          await t.execute(
            sql`select * from app.library_access(${viewer}::uuid)`,
          );
        }),
      ).rejects.toEqual(
        expect.objectContaining({
          cause: expect.objectContaining({ code: "42501" }),
        }),
      );
    }));
});
