import { eq, sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import {
  assignModerator,
  grantPermission,
  listModerators,
  loadPermissions,
  loadStaffRoles,
  removeModerator,
  revokePermission,
} from "@/domain/roles/roles";
import type { Tx } from "./client";
import {
  asUser,
  closeTestDb,
  createUser,
  expectNoAccess,
  inRollback,
} from "./integration-test-utils";
import { createRoleRepository } from "./role-repository";
import {
  moderatorPermissions,
  profiles,
  reports,
  roleAudit,
  userRoles,
} from "./schema";

// Papel de moderador (migration 0070, #671): quem lê o quê, quem atribui,
// auditoria e a policy de leitura das denúncias.
afterAll(closeTestDb);

const INSUFFICIENT_PRIVILEGE = "42501";

function pgError(code: string) {
  return expect.objectContaining({ cause: expect.objectContaining({ code }) });
}

// Dentro de um savepoint: erro de permissão aborta a transação.
function falha(tx: Tx, run: () => Promise<unknown>) {
  return tx.transaction(async () => {
    await run();
  });
}

async function person(tx: Tx, role?: "admin" | "moderator") {
  const id = await createUser(tx, { full_name: "Pessoa de Teste" });
  const handle = `t${id.replaceAll("-", "").slice(0, 12)}`;
  await tx.update(profiles).set({ handle }).where(eq(profiles.id, id));
  if (role) await tx.insert(userRoles).values({ userId: id, role });
  return { id, handle };
}

async function denuncia(tx: Tx, reporterId: string, targetId: string) {
  await tx.insert(reports).values({
    reporterId,
    targetType: "profile",
    targetId,
    targetUserId: targetId,
    reason: "spam",
  });
}

describe("papel de moderador: leitura e escrita direta", () => {
  it("só admin ou moderador moderam; cada pessoa lê só o próprio papel", () =>
    inRollback(async (tx) => {
      const adm = await person(tx, "admin");
      const mod = await person(tx, "moderator");
      const comum = await person(tx);
      for (const [u, esperado] of [
        [adm.id, ["admin", "moderator"]],
        [mod.id, ["moderator"]],
        [comum.id, []],
      ] as const) {
        const repo = await asUser(tx, u, async (utx) =>
          loadStaffRoles({ roles: createRoleRepository(utx) }, { id: u }),
        );
        expect(repo).toEqual(esperado);
      }
      const lidoMod = await asUser(tx, mod.id, (utx) =>
        utx.select().from(userRoles),
      );
      expect(lidoMod.map((r) => r.userId)).toEqual([mod.id]);
      expect(
        await asUser(tx, comum.id, (utx) => utx.select().from(userRoles)),
      ).toHaveLength(0);
    }));

  it("ninguém grava em user_roles pelo cliente, nem admin, nem a própria pessoa", () =>
    inRollback(async (tx) => {
      const adm = await person(tx, "admin");
      const comum = await person(tx);
      for (const u of [adm.id, comum.id]) {
        await expect(
          falha(tx, () =>
            asUser(tx, u, (utx) =>
              utx
                .insert(userRoles)
                .values({ userId: comum.id, role: "moderator" }),
            ),
          ),
        ).rejects.toEqual(pgError(INSUFFICIENT_PRIVILEGE));
      }
      await expect(
        falha(tx, () =>
          asUser(tx, comum.id, (utx) =>
            utx.execute(
              sql`update public.user_roles set role = 'admin' where user_id = ${comum.id}`,
            ),
          ),
        ),
      ).rejects.toEqual(pgError(INSUFFICIENT_PRIVILEGE));
    }));

  it("papel fora da lista é recusado pelo banco", () =>
    inRollback(async (tx) => {
      const p = await person(tx);
      await expect(
        falha(tx, () =>
          tx.insert(userRoles).values({ userId: p.id, role: "dono" }),
        ),
      ).rejects.toEqual(pgError("23514"));
    }));
});

describe("papel de moderador: atribuir e remover", () => {
  it("admin atribui e remove; fica auditado com quem fez", () =>
    inRollback(async (tx) => {
      const adm = await person(tx, "admin");
      const alvo = await person(tx);
      const deps = (utx: Tx) => ({ roles: createRoleRepository(utx) });
      expect(
        await asUser(tx, adm.id, (utx) =>
          assignModerator(deps(utx), alvo.handle.toUpperCase()),
        ),
      ).toEqual({ ok: true, value: {} });
      // Repetir não duplica nem falha.
      expect(
        await asUser(tx, adm.id, (utx) =>
          assignModerator(deps(utx), alvo.handle),
        ),
      ).toEqual({ ok: true, value: {} });
      const lista = await asUser(tx, adm.id, (utx) =>
        listModerators(deps(utx)),
      );
      expect(
        lista.ok && lista.value.moderators.map((m) => m.profile?.handle),
      ).toEqual(expect.arrayContaining([alvo.handle]));
      expect(
        await asUser(tx, alvo.id, (utx) =>
          loadStaffRoles(deps(utx), { id: alvo.id }),
        ),
      ).toEqual(["moderator"]);
      expect(
        await asUser(tx, adm.id, (utx) => removeModerator(deps(utx), alvo.id)),
      ).toEqual({ ok: true, value: {} });
      expect(
        await asUser(tx, alvo.id, (utx) =>
          loadStaffRoles(deps(utx), { id: alvo.id }),
        ),
      ).toEqual([]);
      const log = await asUser(tx, adm.id, (utx) =>
        utx
          .select()
          .from(roleAudit)
          .where(eq(roleAudit.targetUserId, alvo.id))
          .orderBy(roleAudit.id),
      );
      expect(log.map((l) => [l.action, l.role, l.actorId])).toEqual([
        ["role_assigned", "moderator", adm.id],
        ["role_removed", "moderator", adm.id],
      ]);
    }));

  it("moderador e pessoa comum não atribuem nem removem (42501) e não leem a auditoria", () =>
    inRollback(async (tx) => {
      const mod = await person(tx, "moderator");
      const comum = await person(tx);
      const alvo = await person(tx);
      for (const u of [mod.id, comum.id]) {
        await expect(
          falha(tx, () =>
            asUser(tx, u, (utx) =>
              utx.execute(sql`select app.moderator_assign(${alvo.handle})`),
            ),
          ),
        ).rejects.toEqual(pgError(INSUFFICIENT_PRIVILEGE));
        await expect(
          falha(tx, () =>
            asUser(tx, u, (utx) =>
              utx.execute(sql`select app.moderator_remove(${mod.id}::uuid)`),
            ),
          ),
        ).rejects.toEqual(pgError(INSUFFICIENT_PRIVILEGE));
        await expectNoAccess(() =>
          asUser(tx, u, (utx) => utx.select().from(roleAudit)),
        );
      }
    }));

  it("ninguém muda o próprio papel; o papel de admin não é trocado nem removido", () =>
    inRollback(async (tx) => {
      const adm = await person(tx, "admin");
      const outroAdm = await person(tx, "admin");
      const deps = (utx: Tx) => ({ roles: createRoleRepository(utx) });
      expect(
        await asUser(tx, adm.id, (utx) =>
          assignModerator(deps(utx), adm.handle),
        ),
      ).toMatchObject({ error: { code: "FORBIDDEN" } });
      expect(
        await asUser(tx, adm.id, (utx) => removeModerator(deps(utx), adm.id)),
      ).toMatchObject({ error: { code: "FORBIDDEN" } });
      expect(
        await asUser(tx, adm.id, (utx) =>
          assignModerator(deps(utx), outroAdm.handle),
        ),
      ).toMatchObject({ error: { code: "NOT_FOUND" } });
      expect(
        await asUser(tx, adm.id, (utx) =>
          removeModerator(deps(utx), outroAdm.id),
        ),
      ).toMatchObject({ error: { code: "NOT_FOUND" } });
      const [papel] = await tx
        .select()
        .from(userRoles)
        .where(eq(userRoles.userId, outroAdm.id));
      expect(papel.role).toBe("admin");
    }));

  it("nome de usuário inexistente dá NOT_FOUND", () =>
    inRollback(async (tx) => {
      const adm = await person(tx, "admin");
      expect(
        await asUser(tx, adm.id, (utx) =>
          assignModerator({ roles: createRoleRepository(utx) }, "nao.existe"),
        ),
      ).toMatchObject({ error: { code: "NOT_FOUND" } });
    }));

  it("excluir a conta de quem tem o papel não gera registro de remoção", () =>
    inRollback(async (tx) => {
      const mod = await person(tx, "moderator");
      await tx.execute(sql`delete from public.profiles where id = ${mod.id}`);
      const log = await tx
        .select()
        .from(roleAudit)
        .where(eq(roleAudit.targetUserId, mod.id));
      expect(log.map((l) => l.action)).toEqual(["role_assigned"]);
    }));
});

describe("papel de moderador: permissões", () => {
  const deps = (utx: Tx) => ({ roles: createRoleRepository(utx) });

  it("admin dá e tira permissão a moderador; fica auditado; admin vale todas", () =>
    inRollback(async (tx) => {
      const adm = await person(tx, "admin");
      const mod = await person(tx, "moderator");
      const input = { userId: mod.id, permission: "reports" };
      expect(
        await asUser(tx, adm.id, (utx) => grantPermission(deps(utx), input)),
      ).toEqual({ ok: true, value: {} });
      // Repetir não duplica nem falha.
      expect(
        await asUser(tx, adm.id, (utx) => grantPermission(deps(utx), input)),
      ).toEqual({ ok: true, value: {} });
      expect(
        await asUser(tx, mod.id, (utx) =>
          loadPermissions(deps(utx), { id: mod.id }),
        ),
      ).toEqual(["reports"]);
      expect(
        await asUser(tx, adm.id, (utx) =>
          loadPermissions(deps(utx), { id: adm.id }),
        ),
      ).toEqual(["reports", "curation", "sanctions", "ideas"]);
      const lista = await asUser(tx, adm.id, (utx) =>
        listModerators(deps(utx)),
      );
      expect(
        lista.ok &&
          lista.value.moderators.find((m) => m.userId === mod.id)?.permissions,
      ).toEqual(["reports"]);
      expect(
        await asUser(tx, adm.id, (utx) => revokePermission(deps(utx), input)),
      ).toEqual({ ok: true, value: {} });
      const log = await asUser(tx, adm.id, (utx) =>
        utx
          .select()
          .from(roleAudit)
          .where(eq(roleAudit.targetUserId, mod.id))
          .orderBy(roleAudit.id),
      );
      expect(log.map((l) => [l.action, l.detail, l.actorId])).toEqual([
        ["role_assigned", null, null],
        ["permission_granted", "reports", adm.id],
        ["permission_revoked", "reports", adm.id],
      ]);
    }));

  it("moderador sem a permissão não lê as denúncias; com ela, lê", () =>
    inRollback(async (tx) => {
      const adm = await person(tx, "admin");
      const mod = await person(tx, "moderator");
      const a = await person(tx);
      const alvo = await person(tx);
      await denuncia(tx, a.id, alvo.id);
      const leitura = (u: string) =>
        asUser(tx, u, (utx) =>
          utx
            .select({ r: reports.reporterId })
            .from(reports)
            .where(eq(reports.targetId, alvo.id)),
        );
      expect(await leitura(mod.id)).toEqual([]);
      await asUser(tx, adm.id, (utx) =>
        grantPermission(deps(utx), { userId: mod.id, permission: "curation" }),
      );
      expect(await leitura(mod.id)).toEqual([]);
      await asUser(tx, adm.id, (utx) =>
        grantPermission(deps(utx), { userId: mod.id, permission: "reports" }),
      );
      expect(await leitura(mod.id)).toEqual([{ r: a.id }]);
      expect(await leitura(adm.id)).toEqual([{ r: a.id }]);
    }));

  it("moderador, pessoa comum e o próprio moderador não dão permissão (42501); cliente não grava direto", () =>
    inRollback(async (tx) => {
      const mod = await person(tx, "moderator");
      const comum = await person(tx);
      for (const u of [mod.id, comum.id]) {
        await expect(
          falha(tx, () =>
            asUser(tx, u, (utx) =>
              utx.execute(
                sql`select app.moderator_grant(${mod.id}::uuid, 'reports')`,
              ),
            ),
          ),
        ).rejects.toEqual(pgError(INSUFFICIENT_PRIVILEGE));
        await expect(
          falha(tx, () =>
            asUser(tx, u, (utx) =>
              utx
                .insert(moderatorPermissions)
                .values({ userId: mod.id, permission: "reports" }),
            ),
          ),
        ).rejects.toEqual(pgError(INSUFFICIENT_PRIVILEGE));
      }
    }));

  it("só moderador recebe permissão; chave fora do formato é recusada; sair do papel apaga as permissões", () =>
    inRollback(async (tx) => {
      const adm = await person(tx, "admin");
      const comum = await person(tx);
      const mod = await person(tx, "moderator");
      expect(
        await asUser(tx, adm.id, (utx) =>
          grantPermission(deps(utx), {
            userId: comum.id,
            permission: "reports",
          }),
        ),
      ).toMatchObject({ error: { code: "NOT_FOUND" } });
      await asUser(tx, adm.id, (utx) =>
        grantPermission(deps(utx), { userId: mod.id, permission: "curation" }),
      );
      const [r] = await asUser(tx, adm.id, (utx) =>
        utx.execute<{ r: string }>(
          sql`select app.moderator_grant(${mod.id}::uuid, 'Inválida!') as r`,
        ),
      );
      expect(r.r).toBe("invalid");
      await asUser(tx, adm.id, (utx) => removeModerator(deps(utx), mod.id));
      const restantes = await tx
        .select()
        .from(moderatorPermissions)
        .where(eq(moderatorPermissions.userId, mod.id));
      expect(restantes).toEqual([]);
      const log = await tx
        .select()
        .from(roleAudit)
        .where(eq(roleAudit.targetUserId, mod.id))
        .orderBy(roleAudit.id);
      expect(log.map((l) => l.action)).toEqual([
        "role_assigned",
        "permission_granted",
        "role_removed",
      ]);
    }));
});

describe("papel de moderador: denúncias", () => {
  it("moderador com a permissão e admin leem todas as denúncias; pessoa comum, só as próprias", () =>
    inRollback(async (tx) => {
      const mod = await person(tx, "moderator");
      await tx
        .insert(moderatorPermissions)
        .values({ userId: mod.id, permission: "reports" });
      const adm = await person(tx, "admin");
      const a = await person(tx);
      const b = await person(tx);
      const alvo = await person(tx);
      await denuncia(tx, a.id, alvo.id);
      await denuncia(tx, b.id, alvo.id);
      const ids = async (u: string) =>
        (
          await asUser(tx, u, (utx) =>
            utx
              .select({ r: reports.reporterId })
              .from(reports)
              .where(eq(reports.targetId, alvo.id)),
          )
        )
          .map((x) => x.r)
          .sort();
      expect(await ids(mod.id)).toEqual([a.id, b.id].sort());
      expect(await ids(adm.id)).toEqual([a.id, b.id].sort());
      expect(await ids(a.id)).toEqual([a.id]);
      expect(await ids(alvo.id)).toEqual([]);
    }));
});
