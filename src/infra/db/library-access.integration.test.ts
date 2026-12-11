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
// idade e interruptores) e, desde a 0066 (#776), a reciprocidade: quem olha
// também precisa ter a própria biblioteca (e as notas) abertas.
afterAll(closeTestDb);

async function person(tx: Tx, isPrivate = false) {
  const id = await createUser(tx, { full_name: "Pessoa de Teste" });
  await tx
    .update(profiles)
    .set({ handle: `t${id.replaceAll("-", "").slice(0, 12)}`, isPrivate })
    .where(eq(profiles.id, id));
  return id;
}

// Quem olha, com a própria biblioteca aberta (adulto, padrão); `ratings`
// liga também as notas.
async function opener(tx: Tx, ratings = false) {
  const id = await person(tx);
  await tx
    .insert(accountPrivacy)
    .values({ userId: id, birthDate: anos(30), libraryShowRatings: ratings });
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

  it("notas: padrão pela idade, ligado a partir dos 18 anos (#731)", () =>
    inRollback(async (tx) => {
      const adultOwner = await person(tx);
      const minorOwner = await person(tx);
      const undatedOwner = await person(tx);
      const adultViewer = await person(tx);
      const undatedViewer = await person(tx);
      await settings(tx, adultOwner, { birthDate: anos(30) });
      await settings(tx, minorOwner, {
        birthDate: anos(15),
        libraryOpen: true,
      });
      await settings(tx, undatedOwner, { libraryOpen: true });
      await settings(tx, adultViewer, { birthDate: anos(30) });
      await settings(tx, undatedViewer, { libraryOpen: true });
      // Adulto com adulto, sem nenhuma escolha: biblioteca e notas.
      expect(await access(tx, adultViewer, adultOwner)).toEqual([true, true]);
      // Menor e sem data seguem sem notas, mesmo com a biblioteca aberta.
      expect(await access(tx, adultViewer, minorOwner)).toEqual([true, false]);
      expect(await access(tx, adultViewer, undatedOwner)).toEqual([
        true,
        false,
      ]);
      // Quem olha sem data não vê notas (reciprocidade pelo padrão).
      expect(await access(tx, undatedViewer, adultOwner)).toEqual([
        true,
        false,
      ]);
    }));

  it("perfil público de adulto: aberta a quem entrou, notas desligadas", () =>
    inRollback(async (tx) => {
      const owner = await person(tx);
      const viewer = await opener(tx);
      await settings(tx, owner, { birthDate: anos(30) });
      expect(await access(tx, viewer, owner)).toEqual([true, false]);
    }));

  it("menor de 18 anos e quem não informou a data começam fechados", () =>
    inRollback(async (tx) => {
      const minor = await person(tx);
      const undated = await person(tx);
      const viewer = await opener(tx);
      await settings(tx, minor, { birthDate: anos(17) });
      expect(await access(tx, viewer, minor)).toEqual([false, false]);
      expect(await access(tx, viewer, undated)).toEqual([false, false]);
    }));

  it("o interruptor gravado vale mais que o padrão, nos dois sentidos", () =>
    inRollback(async (tx) => {
      const minorOpen = await person(tx);
      const adultClosed = await person(tx);
      const viewer = await opener(tx);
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
      const viewer = await opener(tx);
      await settings(tx, owner, {
        birthDate: anos(30),
        libraryShowRatings: true,
      });
      expect(await access(tx, viewer, owner)).toEqual([true, false]);
      const both = await opener(tx, true);
      expect(await access(tx, both, owner)).toEqual([true, true]);
    }));

  it("perfil privado: só quem segue com vínculo aceito", () =>
    inRollback(async (tx) => {
      const owner = await person(tx, true);
      const accepted = await opener(tx);
      const pending = await opener(tx);
      const stranger = await opener(tx);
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
      const accepted = await opener(tx);
      await settings(tx, owner, { birthDate: anos(30), libraryOpen: false });
      await follow(tx, accepted, owner);
      expect(await access(tx, accepted, owner)).toEqual([false, false]);
    }));

  it("bloqueio em qualquer sentido fecha, mesmo em perfil público", () =>
    inRollback(async (tx) => {
      const owner = await person(tx);
      const blockedByOwner = await opener(tx);
      const blockerOfOwner = await opener(tx);
      await settings(tx, owner, { birthDate: anos(30) });
      await tx.insert(blocks).values([
        { blockerId: owner, blockedId: blockedByOwner },
        { blockerId: blockerOfOwner, blockedId: owner },
      ]);
      expect(await access(tx, blockedByOwner, owner)).toEqual([false, false]);
      expect(await access(tx, blockerOfOwner, owner)).toEqual([false, false]);
    }));

  it("reciprocidade: quem fechou a própria biblioteca não vê a de ninguém", () =>
    inRollback(async (tx) => {
      const owner = await person(tx);
      await settings(tx, owner, { birthDate: anos(30) });
      const closed = await person(tx);
      await settings(tx, closed, { birthDate: anos(30), libraryOpen: false });
      const minor = await person(tx);
      await settings(tx, minor, { birthDate: anos(15) });
      const undated = await person(tx);
      expect(await access(tx, closed, owner)).toEqual([false, false]);
      expect(await access(tx, minor, owner)).toEqual([false, false]);
      expect(await access(tx, undated, owner)).toEqual([false, false]);
      // Reabrir devolve a visão na hora.
      await tx
        .update(accountPrivacy)
        .set({ libraryOpen: true })
        .where(eq(accountPrivacy.userId, closed));
      expect(await access(tx, closed, owner)).toEqual([true, false]);
    }));

  it("reciprocidade: o interruptor aberto de quem olha vale mesmo para menor ou sem data", () =>
    inRollback(async (tx) => {
      const owner = await person(tx);
      await settings(tx, owner, { birthDate: anos(30) });
      const minorOpen = await person(tx);
      await settings(tx, minorOpen, { birthDate: anos(15), libraryOpen: true });
      const undatedOpen = await person(tx);
      await settings(tx, undatedOpen, { libraryOpen: true });
      expect(await access(tx, minorOpen, owner)).toEqual([true, false]);
      expect(await access(tx, undatedOpen, owner)).toEqual([true, false]);
    }));

  it("reciprocidade: notas ligadas com a biblioteca fechada não abrem nada", () =>
    inRollback(async (tx) => {
      const owner = await person(tx);
      await settings(tx, owner, {
        birthDate: anos(30),
        libraryShowRatings: true,
      });
      const viewer = await person(tx);
      await settings(tx, viewer, {
        birthDate: anos(30),
        libraryOpen: false,
        libraryShowRatings: true,
      });
      expect(await access(tx, viewer, owner)).toEqual([false, false]);
    }));

  it("reciprocidade das notas: sem as suas, não vê as dos outros", () =>
    inRollback(async (tx) => {
      const owner = await person(tx);
      await settings(tx, owner, {
        birthDate: anos(30),
        libraryShowRatings: true,
      });
      const off = await opener(tx, false);
      const on = await opener(tx, true);
      expect(await access(tx, off, owner)).toEqual([true, false]);
      expect(await access(tx, on, owner)).toEqual([true, true]);
    }));

  it("o dono com a biblioteca fechada continua vendo a própria, com notas", () =>
    inRollback(async (tx) => {
      const owner = await person(tx);
      await settings(tx, owner, { birthDate: anos(30), libraryOpen: false });
      expect(await access(tx, owner, owner)).toEqual([true, true]);
    }));

  it("pessoa inexistente e visitante sem login recebem tudo falso", () =>
    inRollback(async (tx) => {
      const viewer = await opener(tx);
      const ghost = "00000000-0000-4000-8000-000000000000";
      expect(await access(tx, viewer, ghost)).toEqual([false, false]);
      const rows = await tx.execute(
        sql`select * from app.library_access(${viewer}::uuid)`,
      );
      expect(rows[0]).toEqual({ can_view: false, show_ratings: false });
    }));

  it("a função não é chamável por anon nem por public", () =>
    inRollback(async (tx) => {
      const viewer = await opener(tx);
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
