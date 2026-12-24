import { eq, sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import type { Tx } from "./client";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";
import { createModerationRepository } from "./moderation-repository";
import {
  accountSanctions,
  blocks,
  moderatorPermissions,
  profiles,
  userRoles,
} from "./schema";

// Contas para sancionar sem denúncia (migration 0088, #963): quem lê, o que a
// busca alcança e o que a lista traz. Filtra pelos ids criados: o flomo-dev tem
// dados reais.
afterAll(closeTestDb);

async function person(tx: Tx, permissions?: string[]) {
  const id = await createUser(tx, { full_name: "Pessoa de Teste" });
  const handle = `t${id.replaceAll("-", "").slice(0, 12)}`;
  await tx.update(profiles).set({ handle }).where(eq(profiles.id, id));
  if (permissions) {
    await tx.insert(userRoles).values({ userId: id, role: "moderator" });
    for (const permission of permissions) {
      await tx.insert(moderatorPermissions).values({ userId: id, permission });
    }
  }
  return { id, handle };
}

type Row = {
  user_id: string;
  handle: string;
  restriction: string | null;
  ends_at: Date | null;
};

async function call(tx: Tx, userId: string, query: ReturnType<typeof sql>) {
  // Savepoint: o erro esperado não pode abortar a transação do teste.
  return tx.transaction((sp) =>
    asUser(sp, userId, async (utx) => utx.execute<Row>(query)),
  );
}

const find = (tx: Tx, actor: string, handle: string) =>
  call(tx, actor, sql`select * from app.moderation_account_find(${handle})`);

const restricted = (tx: Tx, actor: string, limit = 100, offset = 0) =>
  call(
    tx,
    actor,
    sql`select * from app.moderation_restricted_accounts(${limit}::integer, ${offset}::integer)`,
  );

const apply = (
  tx: Tx,
  actor: string,
  user: string,
  kind: string,
  days: number | null = null,
) =>
  call(
    tx,
    actor,
    sql`select app.moderation_sanction_apply(${user}::uuid, ${kind}, ${days}::integer, 'Motivo da sanção')`,
  );

describe("encontrar conta para sancionar", () => {
  it("só quem tem `sanctions` lê a busca e a lista", () =>
    inRollback(async (tx) => {
      const soReports = await person(tx, ["reports"]);
      const comum = await person(tx);
      const alvo = await person(tx);
      for (const actor of [soReports.id, comum.id]) {
        await expect(find(tx, actor, alvo.handle)).rejects.toMatchObject({
          cause: { code: "42501" },
        });
        await expect(restricted(tx, actor)).rejects.toMatchObject({
          cause: { code: "42501" },
        });
      }
    }));

  it("alcança perfil privado e quem bloqueou o moderador, só com o necessário", () =>
    inRollback(async (tx) => {
      const mod = await person(tx, ["sanctions"]);
      const alvo = await person(tx);
      await tx
        .update(profiles)
        .set({ isPrivate: true })
        .where(eq(profiles.id, alvo.id));
      await tx.insert(blocks).values({ blockerId: alvo.id, blockedId: mod.id });
      const [row] = await find(tx, mod.id, ` @${alvo.handle.toUpperCase()} `);
      expect(row).toMatchObject({
        user_id: alvo.id,
        handle: alvo.handle,
        restriction: null,
        ends_at: null,
      });
      expect(Object.keys(row).sort()).toEqual([
        "avatar_url",
        "display_name",
        "ends_at",
        "handle",
        "restriction",
        "user_id",
      ]);
    }));

  it("exige o nome de usuário inteiro", () =>
    inRollback(async (tx) => {
      const mod = await person(tx, ["sanctions"]);
      const alvo = await person(tx);
      expect(await find(tx, mod.id, alvo.handle.slice(0, -1))).toHaveLength(0);
      expect(await find(tx, mod.id, "")).toHaveLength(0);
    }));

  it("a lista traz suspensão e banimento em vigor, não advertência nem o que acabou", () =>
    inRollback(async (tx) => {
      const mod = await person(tx, ["sanctions"]);
      const admin = await person(tx);
      await tx.insert(userRoles).values({ userId: admin.id, role: "admin" });
      const suspenso = await person(tx);
      const banido = await person(tx);
      const advertido = await person(tx);
      const vencido = await person(tx);
      const desfeito = await person(tx);
      await apply(tx, mod.id, suspenso.id, "suspend", 7);
      await apply(tx, mod.id, banido.id, "suspend", 1);
      await apply(tx, admin.id, banido.id, "ban");
      await apply(tx, mod.id, advertido.id, "warn");
      await apply(tx, mod.id, vencido.id, "suspend", 1);
      await apply(tx, mod.id, desfeito.id, "suspend", 1);
      await tx
        .update(accountSanctions)
        .set({ endsAt: sql`now() - interval '1 second'` })
        .where(eq(accountSanctions.userId, vencido.id));
      await tx
        .update(accountSanctions)
        .set({ liftedAt: sql`now()` })
        .where(eq(accountSanctions.userId, desfeito.id));

      const ids = new Set<string>(
        [suspenso, banido, advertido, vencido, desfeito].map((p) => p.id),
      );
      const rows = (await restricted(tx, mod.id)).filter((r) =>
        ids.has(r.user_id),
      );
      expect(rows).toHaveLength(2);
      const byId = new Map(rows.map((r) => [r.user_id, r]));
      expect(byId.get(suspenso.id)?.restriction).toBe("suspended");
      expect(byId.get(suspenso.id)?.ends_at).not.toBeNull();
      expect(byId.get(banido.id)).toMatchObject({
        restriction: "banned",
        ends_at: null,
      });
      const [found] = await find(tx, mod.id, suspenso.handle);
      expect(found.restriction).toBe("suspended");
      expect(found.ends_at).not.toBeNull();
    }));

  it("o repositório traduz as linhas e a falta de permissão", () =>
    inRollback(async (tx) => {
      const mod = await person(tx, ["sanctions"]);
      const comum = await person(tx);
      const alvo = await person(tx);
      await apply(tx, mod.id, alvo.id, "suspend", 1);
      const account = await asUser(tx, mod.id, (utx) =>
        createModerationRepository(utx).findSanctionAccount(alvo.handle),
      );
      expect(account).toMatchObject({
        userId: alvo.id,
        handle: alvo.handle,
        restriction: { kind: "suspended", endsAt: expect.any(Date) },
      });
      expect(
        await asUser(tx, comum.id, (utx) =>
          createModerationRepository(utx).listRestrictedAccounts(10, 0),
        ),
      ).toBe("forbidden");
    }));

  it("pagina sem repetir conta", () =>
    inRollback(async (tx) => {
      const mod = await person(tx, ["sanctions"]);
      for (const alvo of [await person(tx), await person(tx)]) {
        await apply(tx, mod.id, alvo.id, "suspend", 1);
      }
      const [first] = await restricted(tx, mod.id, 1, 0);
      const [second] = await restricted(tx, mod.id, 1, 1);
      expect(first.user_id).not.toBe(second.user_id);
    }));

  it("recusa limite fora de 1 a 100 e início negativo", () =>
    inRollback(async (tx) => {
      const mod = await person(tx, ["sanctions"]);
      for (const limit of [0, 101]) {
        await expect(restricted(tx, mod.id, limit)).rejects.toMatchObject({
          cause: { code: "22023" },
        });
      }
      await expect(restricted(tx, mod.id, 10, -1)).rejects.toMatchObject({
        cause: { code: "22023" },
      });
    }));
});
