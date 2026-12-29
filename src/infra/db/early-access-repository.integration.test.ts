import { eq, sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import {
  createFeature,
  createInviteCode,
  decideRequest,
  grantAccess,
  isFeatureEnabled,
  listFeatures,
  listInviteCodes,
  listMembers,
  listPendingRequests,
  redeemInviteCode,
  requestAccess,
  revokeAccess,
  setFeatureState,
} from "@/domain/early-access/early-access";
import type { Tx } from "./client";
import { createEarlyAccessRepository } from "./early-access-repository";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";
import { earlyAccessMembers, profiles, userRoles } from "./schema";

// Casos de uso do acesso antecipado sobre o repositório real (migrations 0042 a
// 0044): o que o banco garante aparece como o resultado do caso de uso.
afterAll(closeTestDb);

async function com<T>(
  tx: Tx,
  userId: string,
  fn: (deps: {
    earlyAccess: ReturnType<typeof createEarlyAccessRepository>;
  }) => Promise<T>,
) {
  return asUser(tx, userId, (utx) =>
    fn({ earlyAccess: createEarlyAccessRepository(utx) }),
  );
}

async function admin(tx: Tx) {
  const id = await createUser(tx);
  await tx.insert(userRoles).values({ userId: id, role: "admin" });
  return id;
}

async function limite(tx: Tx, max = 100) {
  await tx.execute(sql`delete from public.early_access_limits`);
  await tx.execute(
    sql`insert into public.early_access_limits (window_seconds, max_count) values (3600, ${max})`,
  );
}

describe("acesso antecipado nos casos de uso, com o banco real", () => {
  it("funcionalidade nova some para todos; o programa a vê; todos a liberam", () =>
    inRollback(async (tx) => {
      const adm = await admin(tx);
      const membro = await createUser(tx);
      const comum = await createUser(tx);
      // O handle provisório não passa no contrato de liberação por handle.
      await tx
        .update(profiles)
        .set({ handle: "membro.teste" })
        .where(eq(profiles.id, membro));

      await com(tx, adm, (d) =>
        createFeature(d, { key: "nova", name: "Nova" }),
      );
      expect(
        await com(tx, membro, (d) =>
          isFeatureEnabled(d, { id: membro }, "nova"),
        ),
      ).toBe(false);

      await com(tx, adm, (d) =>
        setFeatureState(d, { key: "nova", state: "early_access" }),
      );
      await com(tx, adm, (d) =>
        grantAccess(d, { id: adm }, { handle: "membro.teste" }),
      );
      expect(
        await com(tx, membro, (d) =>
          isFeatureEnabled(d, { id: membro }, "nova"),
        ),
      ).toBe(true);
      expect(
        await com(tx, comum, (d) => isFeatureEnabled(d, { id: comum }, "nova")),
      ).toBe(false);

      await com(tx, adm, (d) => revokeAccess(d, { userId: membro }));
      expect(
        await com(tx, membro, (d) =>
          isFeatureEnabled(d, { id: membro }, "nova"),
        ),
      ).toBe(false);

      await com(tx, adm, (d) =>
        setFeatureState(d, { key: "nova", state: "all" }),
      );
      expect(
        await com(tx, comum, (d) => isFeatureEnabled(d, { id: comum }, "nova")),
      ).toBe(true);
    }));

  it("admin vê desde quando a funcionalidade está no estado atual", () =>
    inRollback(async (tx) => {
      const adm = await admin(tx);
      await com(tx, adm, (d) =>
        createFeature(d, { key: "nova", name: "Nova" }),
      );
      const desde = async () => {
        const result = await com(tx, adm, (d) => listFeatures(d));
        if (!result.ok) throw new Error(result.error.code);
        return result.value.features.find((f) => f.key === "nova")?.since;
      };
      expect(await desde()).toBeNull();

      await com(tx, adm, (d) =>
        setFeatureState(d, { key: "nova", state: "early_access" }),
      );
      expect(await desde()).toBeInstanceOf(Date);
    }));

  it("admin lista vários membros e pedidos com nome, handle e foto, inclusive de perfil privado", () =>
    inRollback(async (tx) => {
      // O ambiente pode ter membros e pedidos reais: parte-se de zero na
      // transação (desfeita no fim).
      await tx.execute(sql`delete from public.early_access_redemptions`);
      await tx.execute(sql`delete from public.early_access_requests`);
      await tx.execute(sql`delete from public.early_access_members`);
      const adm = await admin(tx);
      const a = await createUser(tx);
      const b = await createUser(tx);
      const c = await createUser(tx);
      await tx
        .update(profiles)
        .set({ displayName: "Pessoa Privada", isPrivate: true })
        .where(eq(profiles.id, b));
      await tx
        .insert(earlyAccessMembers)
        .values([a, b, c].map((userId) => ({ userId, source: "manual" })));
      // Quem já está no programa não gera pedido: os pedidos vêm de outras
      // três pessoas, uma delas de perfil privado.
      const solicitantes = [
        await createUser(tx),
        await createUser(tx),
        await createUser(tx),
      ];
      await tx
        .update(profiles)
        .set({ isPrivate: true })
        .where(eq(profiles.id, solicitantes[0]));
      for (const id of solicitantes) {
        await com(tx, id, (d) => requestAccess(d, { id }));
      }

      const members = await com(tx, adm, (d) => listMembers(d));
      expect(members.ok).toBe(true);
      if (!members.ok) return;
      expect(members.value.members.map((m) => m.userId).sort()).toEqual(
        [a, b, c].sort(),
      );
      const privado = members.value.members.find((m) => m.userId === b);
      expect(privado?.profile?.displayName).toBe("Pessoa Privada");
      expect(privado?.profile?.handle).toBeTruthy();

      const requests = await com(tx, adm, (d) => listPendingRequests(d));
      expect(requests.ok).toBe(true);
      if (!requests.ok) return;
      expect(requests.value.requests).toHaveLength(3);
      expect(requests.value.requests.every((r) => r.profile !== null)).toBe(
        true,
      );
    }));

  it("pessoa comum recebe FORBIDDEN nas ações de quem administra", () =>
    inRollback(async (tx) => {
      const comum = await createUser(tx);
      const r = await com(tx, comum, (d) =>
        createFeature(d, { key: "nova", name: "Nova" }),
      );
      expect(r).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
      const c = await com(tx, comum, (d) =>
        createInviteCode(d, { id: comum }, { maxUses: 1 }),
      );
      expect(c).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
    }));

  it("pedido: a pessoa pede, o admin aprova e a pessoa entra no programa", () =>
    inRollback(async (tx) => {
      const adm = await admin(tx);
      const pessoa = await createUser(tx);
      expect(
        await com(tx, pessoa, (d) => requestAccess(d, { id: pessoa })),
      ).toEqual({
        ok: true,
        value: { status: "pending" },
      });
      expect(
        await com(tx, pessoa, (d) => requestAccess(d, { id: pessoa })),
      ).toEqual({
        ok: true,
        value: { status: "pending" },
      });
      expect(
        await com(tx, adm, (d) =>
          decideRequest(
            d,
            { id: adm },
            { userId: pessoa, decision: "approved" },
          ),
        ),
      ).toMatchObject({ ok: true });
      expect(
        await com(tx, adm, (d) =>
          decideRequest(d, { id: adm }, { userId: pessoa, decision: "denied" }),
        ),
      ).toMatchObject({ ok: false, error: { code: "ALREADY_DECIDED" } });
      expect(
        await com(tx, pessoa, (d) => requestAccess(d, { id: pessoa })),
      ).toEqual({
        ok: true,
        value: { status: "approved" },
      });
      await com(tx, adm, (d) =>
        createFeature(d, { key: "nova", name: "Nova" }),
      );
      await com(tx, adm, (d) =>
        setFeatureState(d, { key: "nova", state: "early_access" }),
      );
      expect(
        await com(tx, pessoa, (d) =>
          isFeatureEnabled(d, { id: pessoa }, "nova"),
        ),
      ).toBe(true);
    }));

  it("código: admin cria, a pessoa resgata, o limite de usos vale e o texto não fica no banco", () =>
    inRollback(async (tx) => {
      await limite(tx);
      const adm = await admin(tx);
      const um = await createUser(tx);
      const dois = await createUser(tx);
      const criado = await com(tx, adm, (d) =>
        createInviteCode(d, { id: adm }, { maxUses: 1 }),
      );
      if (!criado.ok) throw new Error("não criou");
      const { code } = criado.value;
      expect(code).toMatch(/^[A-Z2-9]{12}$/);

      expect(
        await com(tx, um, (d) =>
          redeemInviteCode(d, { code: code.toLowerCase() }),
        ),
      ).toMatchObject({ ok: true });
      expect(
        await com(tx, dois, (d) => redeemInviteCode(d, { code })),
      ).toMatchObject({
        ok: false,
        error: { code: "INVALID_CODE" },
      });
      expect(
        await com(tx, dois, (d) =>
          redeemInviteCode(d, { code: "AAAAAAAAAAAA" }),
        ),
      ).toMatchObject({
        ok: false,
        error: { code: "INVALID_CODE" },
      });

      const lista = await com(tx, adm, (d) => listInviteCodes(d));
      expect(lista).toMatchObject({ ok: true });
      if (lista.ok) {
        expect(lista.value.codes[0]).toMatchObject({
          usedCount: 1,
          maxUses: 1,
        });
        expect(JSON.stringify(lista.value)).not.toContain(code);
      }
      const guardado = await tx.execute<{ code_hash: string }>(
        sql`select code_hash from public.early_access_codes`,
      );
      expect(JSON.stringify(guardado)).not.toContain(code);
    }));

  it("acima do limite de tentativas dá RATE_LIMITED e a transação segue usável", () =>
    inRollback(async (tx) => {
      await limite(tx, 1);
      const pessoa = await createUser(tx);
      await com(tx, pessoa, (d) =>
        redeemInviteCode(d, { code: "BBBBBBBBBBBB" }),
      );
      const r = await com(tx, pessoa, (d) =>
        redeemInviteCode(d, { code: "BBBBBBBBBBBB" }),
      );
      expect(r).toMatchObject({ ok: false, error: { code: "RATE_LIMITED" } });
      expect(
        await com(tx, pessoa, (d) =>
          isFeatureEnabled(d, { id: pessoa }, "nova"),
        ),
      ).toBe(false);
    }));
});
