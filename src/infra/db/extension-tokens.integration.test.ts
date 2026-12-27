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
  createExtensionTokenRepository,
  resolveExtensionToken,
} from "./extension-token-repository";
import { extensionTokens } from "./schema";

// Tokens da extensão de navegador (migration 0101, #225).
afterAll(closeTestDb);

const HASH = "a".repeat(64);
const DENIED = expect.objectContaining({
  cause: expect.objectContaining({ code: "42501" }),
});

function createToken(tx: Tx, userId: string, tokenHash = HASH) {
  return asUser(tx, userId, (t) =>
    t
      .insert(extensionTokens)
      .values({ userId, name: "Notebook", tokenHash })
      .returning({ id: extensionTokens.id }),
  );
}

// Como a rota da extensão: sem sessão, com o usuário do servidor.
async function useToken(tx: Tx, tokenHash = HASH) {
  // No flomo-dev o administrador precisa do papel antes de assumi-lo.
  await tx.execute(
    sql`grant flomo_app to current_user with inherit false, set true`,
  );
  await tx.execute(sql`set local role flomo_app`);
  const [row] = await tx.execute<{ user_id: string | null }>(
    sql`select app.use_extension_token(${tokenHash}) as user_id`,
  );
  await tx.execute(sql`reset role`);
  return row.user_id;
}

describe("tokens da extensão", () => {
  it("devolve o dono e registra o uso", () =>
    inRollback(async (tx) => {
      const userId = await createUser(tx);
      await createToken(tx, userId);

      expect(await useToken(tx)).toBe(userId);
      expect(await useToken(tx, "b".repeat(64))).toBeNull();
      const [token] = await tx.select().from(extensionTokens);
      expect(token.lastUsedAt).not.toBeNull();
    }));

  it("token revogado não vale mais nem volta a valer", () =>
    inRollback(async (tx) => {
      const userId = await createUser(tx);
      const [{ id }] = await createToken(tx, userId);
      const revoke = (revokedAt: Date | null) =>
        asUser(tx, userId, (t) =>
          t
            .update(extensionTokens)
            .set({ revokedAt })
            .where(eq(extensionTokens.id, id))
            .returning({ id: extensionTokens.id }),
        );

      expect(await revoke(new Date())).toHaveLength(1);
      expect(await useToken(tx)).toBeNull();
      await expect(tx.transaction(() => revoke(null))).rejects.toEqual(DENIED);
    }));

  it("outra conta não vê nem revoga", () =>
    inRollback(async (tx) => {
      const owner = await createUser(tx);
      const other = await createUser(tx);
      await createToken(tx, owner);

      const seen = await asUser(tx, other, (t) =>
        t.select().from(extensionTokens),
      );
      const revoked = await asUser(tx, other, (t) =>
        t
          .update(extensionTokens)
          .set({ revokedAt: new Date() })
          .returning({ id: extensionTokens.id }),
      );
      expect(seen).toEqual([]);
      expect(revoked).toEqual([]);
      await expect(
        tx.transaction((s) =>
          asUser(s, other, (t) =>
            t
              .insert(extensionTokens)
              .values({ userId: owner, name: "x", tokenHash: "c".repeat(64) }),
          ),
        ),
      ).rejects.toEqual(DENIED);
    }));

  it("o dono não apaga, não troca o hash e não executa a função", () =>
    inRollback(async (tx) => {
      const userId = await createUser(tx);
      await createToken(tx, userId);
      const attempts = [
        (t: Tx) => t.delete(extensionTokens),
        (t: Tx) => t.update(extensionTokens).set({ tokenHash: "d".repeat(64) }),
        (t: Tx) => t.execute(sql`select app.use_extension_token(${HASH})`),
      ];
      for (const attempt of attempts) {
        await expect(
          tx.transaction((s) => asUser(s, userId, async (t) => attempt(t))),
        ).rejects.toEqual(DENIED);
      }
    }));

  it("o repositório cria, lista, resolve e revoga", () =>
    inRollback(async (tx) => {
      const userId = await createUser(tx);
      const asOwner = <T>(
        fn: (
          r: ReturnType<typeof createExtensionTokenRepository>,
        ) => Promise<T>,
      ) => asUser(tx, userId, (t) => fn(createExtensionTokenRepository(t)));
      const resolve = async () => {
        await tx.execute(
          sql`grant flomo_app to current_user with inherit false, set true`,
        );
        await tx.execute(sql`set local role flomo_app`);
        const owner = await resolveExtensionToken(tx, HASH);
        await tx.execute(sql`reset role`);
        return owner;
      };

      const id = await asOwner((r) => r.create(userId, "Notebook", HASH));
      expect(await resolve()).toBe(userId);
      expect(await asOwner((r) => r.list(userId))).toMatchObject([
        { id, name: "Notebook", revokedAt: null },
      ]);
      expect(await asOwner((r) => r.revoke(userId, id, new Date()))).toBe(true);
      expect(await asOwner((r) => r.revoke(userId, id, new Date()))).toBe(
        false,
      );
      expect(await resolve()).toBeNull();
    }));
});
