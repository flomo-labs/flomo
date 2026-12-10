import { eq, sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { createProfileRepository } from "./profile-repository";
import type { Tx } from "./client";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";
import { blocks, follows, profiles } from "./schema";

// Exercita a migration 0065 (#630): forma da lista de links, escrita só pelo
// dono e `app.profile_links` com a visibilidade da bio.
afterAll(closeTestDb);

const LINKS = [
  { network: "instagram", username: "ana.silva" },
  { network: "x", username: "ana_s" },
];

async function person(tx: Tx, isPrivate = false, links: unknown = LINKS) {
  const id = await createUser(tx, { full_name: "Pessoa de Teste" });
  await tx
    .update(profiles)
    .set({
      handle: `t${id.replaceAll("-", "").slice(0, 12)}`,
      isPrivate,
      socialLinks: links as never,
    })
    .where(eq(profiles.id, id));
  return id;
}

async function linksSeenBy(tx: Tx, viewer: string, owner: string) {
  return asUser(tx, viewer, (u) =>
    createProfileRepository(u).getSocialLinks(owner),
  );
}

function pgError(code: string) {
  return expect.objectContaining({ cause: expect.objectContaining({ code }) });
}

describe("links de redes sociais do perfil", () => {
  it("perfil novo nasce sem links", () =>
    inRollback(async (tx) => {
      const id = await createUser(tx);
      const [row] = await tx.select().from(profiles).where(eq(profiles.id, id));
      expect(row.socialLinks).toEqual([]);
    }));

  it.each([
    ["não é lista", { network: "x", username: "ana" }],
    ["rede desconhecida", [{ network: "orkut", username: "ana" }]],
    ["chave extra", [{ network: "x", username: "ana", url: "https://a.b" }]],
    [
      "endereço no lugar do nome",
      [{ network: "x", username: "https://a.b/c" }],
    ],
    ["rede repetida", [LINKS[1], { network: "x", username: "outra" }]],
    ["nome vazio", [{ network: "x", username: "" }]],
    ["nome de tipo errado", [{ network: "x", username: 5 }]],
    [
      "mais de 7",
      Array.from({ length: 8 }, (_, i) => ({
        network: "x",
        username: `u${i}`,
      })),
    ],
  ])("o banco recusa: %s", (_nome, links) =>
    inRollback(async (tx) => {
      const id = await createUser(tx);
      await expect(
        tx.transaction((t) =>
          t
            .update(profiles)
            .set({ socialLinks: links as never })
            .where(eq(profiles.id, id)),
        ),
      ).rejects.toEqual(pgError("23514"));
    }),
  );

  it("só o dono grava os próprios links", () =>
    inRollback(async (tx) => {
      const owner = await person(tx, false, []);
      const other = await person(tx, false, []);
      await asUser(tx, owner, (u) =>
        u
          .update(profiles)
          .set({ socialLinks: LINKS as never })
          .where(eq(profiles.id, owner)),
      );
      const changed = await asUser(tx, other, (u) =>
        u
          .update(profiles)
          .set({ socialLinks: [] })
          .where(eq(profiles.id, owner))
          .returning({ id: profiles.id }),
      ).catch(() => []);
      expect(changed).toHaveLength(0);
      expect(await linksSeenBy(tx, other, owner)).toEqual(LINKS);
    }));

  it("perfil público: qualquer pessoa logada vê; o dono sempre vê", () =>
    inRollback(async (tx) => {
      const owner = await person(tx);
      const viewer = await person(tx);
      expect(await linksSeenBy(tx, viewer, owner)).toEqual(LINKS);
      expect(await linksSeenBy(tx, owner, owner)).toEqual(LINKS);
    }));

  it("perfil privado: só o dono e quem segue com vínculo aceito", () =>
    inRollback(async (tx) => {
      const owner = await person(tx, true);
      const accepted = await person(tx);
      const pending = await person(tx);
      const stranger = await person(tx);
      await tx.insert(follows).values([
        { followerId: accepted, followeeId: owner },
        { followerId: pending, followeeId: owner },
      ]);
      await tx
        .update(follows)
        .set({ status: "accepted" })
        .where(eq(follows.followerId, accepted));
      expect(await linksSeenBy(tx, owner, owner)).toEqual(LINKS);
      expect(await linksSeenBy(tx, accepted, owner)).toEqual(LINKS);
      expect(await linksSeenBy(tx, pending, owner)).toEqual([]);
      expect(await linksSeenBy(tx, stranger, owner)).toEqual([]);
    }));

  it("bloqueio em qualquer sentido esconde os links", () =>
    inRollback(async (tx) => {
      const owner = await person(tx);
      const blockedByOwner = await person(tx);
      const blockerOfOwner = await person(tx);
      await tx.insert(blocks).values([
        { blockerId: owner, blockedId: blockedByOwner },
        { blockerId: blockerOfOwner, blockedId: owner },
      ]);
      expect(await linksSeenBy(tx, blockedByOwner, owner)).toEqual([]);
      expect(await linksSeenBy(tx, blockerOfOwner, owner)).toEqual([]);
    }));

  it("sem login ou perfil inexistente: lista vazia; anon não chama", () =>
    inRollback(async (tx) => {
      const owner = await person(tx);
      const rows = await tx.execute(
        sql`select app.profile_links(${owner}::uuid) as links`,
      );
      expect(rows[0].links).toEqual([]);
      const viewer = await person(tx);
      expect(
        await linksSeenBy(tx, viewer, "00000000-0000-4000-8000-000000000000"),
      ).toEqual([]);
      await expect(
        tx.transaction(async (t) => {
          await t.execute(sql`set local role anon`);
          await t.execute(sql`select app.profile_links(${owner}::uuid)`);
        }),
      ).rejects.toEqual(pgError("42501"));
    }));
});
