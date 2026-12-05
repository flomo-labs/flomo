import { eq, sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";
import {
  earlyAccessAudit,
  earlyAccessCodes,
  earlyAccessFeatures,
  earlyAccessMembers,
  earlyAccessRequests,
  userRoles,
} from "./schema";

// Exercita a migration 0042 (#449): papel de administração, decisão de
// liberação (`app.feature_enabled`), RLS das tabelas do acesso antecipado e
// auditoria.
afterAll(closeTestDb);

const INSUFFICIENT_PRIVILEGE = "42501";
const CHECK_VIOLATION = "23514";

function pgError(code: string) {
  return expect.objectContaining({ cause: expect.objectContaining({ code }) });
}

// Sempre dentro de um savepoint: erro de permissão aborta a transação.
function falha(
  tx: Parameters<Parameters<typeof inRollback>[0]>[0],
  run: () => Promise<unknown>,
) {
  return tx.transaction(async () => {
    await run();
  });
}

async function admin(tx: Parameters<Parameters<typeof inRollback>[0]>[0]) {
  const id = await createUser(tx);
  await tx.insert(userRoles).values({ userId: id, role: "admin" });
  return id;
}

async function habilitada(
  tx: Parameters<Parameters<typeof inRollback>[0]>[0],
  user: string,
  key: string,
) {
  const rows = await asUser(tx, user, (utx) =>
    utx.execute(sql`select app.feature_enabled(${key}) as ok`),
  );
  return (rows[0] as { ok: boolean }).ok;
}

describe("acesso antecipado: papéis e decisão", () => {
  it("só quem tem papel admin é administrador; a pessoa comum lê só o próprio papel", () =>
    inRollback(async (tx) => {
      const adm = await admin(tx);
      const comum = await createUser(tx);
      const lidoComum = await asUser(tx, comum, (utx) =>
        utx.select().from(userRoles),
      );
      expect(lidoComum).toHaveLength(0);
      const lidoAdm = await asUser(tx, adm, (utx) =>
        utx.select().from(userRoles),
      );
      expect(lidoAdm).toHaveLength(1);
      await expect(
        falha(tx, () =>
          asUser(tx, comum, (utx) =>
            utx.insert(userRoles).values({ userId: comum, role: "admin" }),
          ),
        ),
      ).rejects.toEqual(pgError(INSUFFICIENT_PRIVILEGE));
    }));

  it("funcionalidade sem linha ou desligada some para todos, inclusive admin e membro", () =>
    inRollback(async (tx) => {
      const adm = await admin(tx);
      const membro = await createUser(tx);
      await tx
        .insert(earlyAccessMembers)
        .values({ userId: membro, source: "manual" });
      expect(await habilitada(tx, membro, "nova")).toBe(false);
      await tx
        .insert(earlyAccessFeatures)
        .values({ key: "nova", name: "Nova" });
      expect(await habilitada(tx, membro, "nova")).toBe(false);
      expect(await habilitada(tx, adm, "nova")).toBe(false);
    }));

  it("em acesso antecipado só o programa vê; em todos, qualquer pessoa", () =>
    inRollback(async (tx) => {
      const membro = await createUser(tx);
      const outro = await createUser(tx);
      await tx
        .insert(earlyAccessMembers)
        .values({ userId: membro, source: "invite" });
      await tx
        .insert(earlyAccessFeatures)
        .values({ key: "nova", name: "Nova", state: "early_access" });
      expect(await habilitada(tx, membro, "nova")).toBe(true);
      expect(await habilitada(tx, outro, "nova")).toBe(false);
      await tx
        .update(earlyAccessFeatures)
        .set({ state: "all" })
        .where(eq(earlyAccessFeatures.key, "nova"));
      expect(await habilitada(tx, outro, "nova")).toBe(true);
      // Revogação vale na próxima consulta.
      await tx
        .update(earlyAccessFeatures)
        .set({ state: "early_access" })
        .where(eq(earlyAccessFeatures.key, "nova"));
      await tx
        .delete(earlyAccessMembers)
        .where(eq(earlyAccessMembers.userId, membro));
      expect(await habilitada(tx, membro, "nova")).toBe(false);
    }));

  it("a pessoa comum não lê nem grava funcionalidades; admin sim", () =>
    inRollback(async (tx) => {
      const adm = await admin(tx);
      const comum = await createUser(tx);
      await asUser(tx, adm, (utx) =>
        utx
          .insert(earlyAccessFeatures)
          .values({ key: "nova", name: "Nova", state: "early_access" }),
      );
      expect(
        await asUser(tx, comum, (utx) =>
          utx.select().from(earlyAccessFeatures),
        ),
      ).toHaveLength(0);
      expect(
        await asUser(tx, adm, (utx) => utx.select().from(earlyAccessFeatures)),
      ).toHaveLength(1);
      await expect(
        falha(tx, () =>
          asUser(tx, comum, (utx) =>
            utx
              .insert(earlyAccessFeatures)
              .values({ key: "outra", name: "Outra", state: "all" }),
          ),
        ),
      ).rejects.toEqual(pgError(INSUFFICIENT_PRIVILEGE));
      // Estado inválido não passa.
      await expect(
        falha(tx, () =>
          asUser(tx, adm, (utx) =>
            utx
              .insert(earlyAccessFeatures)
              .values({ key: "ruim", name: "Ruim", state: "ligada" }),
          ),
        ),
      ).rejects.toEqual(pgError(CHECK_VIOLATION));
    }));
});

describe("acesso antecipado: membros, pedidos e códigos", () => {
  it("só admin libera e revoga; a pessoa comum só vê a própria linha", () =>
    inRollback(async (tx) => {
      const adm = await admin(tx);
      const alvo = await createUser(tx);
      const comum = await createUser(tx);
      await asUser(tx, adm, (utx) =>
        utx
          .insert(earlyAccessMembers)
          .values({ userId: alvo, source: "manual", grantedBy: adm }),
      );
      await expect(
        falha(tx, () =>
          asUser(tx, comum, (utx) =>
            utx
              .insert(earlyAccessMembers)
              .values({ userId: comum, source: "manual" }),
          ),
        ),
      ).rejects.toEqual(pgError(INSUFFICIENT_PRIVILEGE));
      expect(
        await asUser(tx, comum, (utx) => utx.select().from(earlyAccessMembers)),
      ).toHaveLength(0);
      expect(
        await asUser(tx, alvo, (utx) => utx.select().from(earlyAccessMembers)),
      ).toHaveLength(1);
      // Revogar por quem não administra não apaga nada.
      await asUser(tx, comum, (utx) =>
        utx
          .delete(earlyAccessMembers)
          .where(eq(earlyAccessMembers.userId, alvo)),
      );
      expect(await habilitada(tx, alvo, "x")).toBe(false);
      await asUser(tx, adm, (utx) =>
        utx
          .delete(earlyAccessMembers)
          .where(eq(earlyAccessMembers.userId, alvo)),
      );
      expect(
        await tx
          .select()
          .from(earlyAccessMembers)
          .where(eq(earlyAccessMembers.userId, alvo)),
      ).toHaveLength(0);
    }));

  it("pedido: a pessoa cria o seu como pendente, não aprova o próprio e admin decide", () =>
    inRollback(async (tx) => {
      const adm = await admin(tx);
      const pessoa = await createUser(tx);
      await asUser(tx, pessoa, (utx) =>
        utx.insert(earlyAccessRequests).values({ userId: pessoa }),
      );
      // Um pedido por pessoa.
      await expect(
        falha(tx, () =>
          asUser(tx, pessoa, (utx) =>
            utx.insert(earlyAccessRequests).values({ userId: pessoa }),
          ),
        ),
      ).rejects.toEqual(pgError("23505"));
      // Não cria já aprovado nem em nome de outra pessoa.
      const outra = await createUser(tx);
      await expect(
        falha(tx, () =>
          asUser(tx, outra, (utx) =>
            utx.insert(earlyAccessRequests).values({
              userId: outra,
              status: "approved",
              decidedAt: new Date(),
            }),
          ),
        ),
      ).rejects.toEqual(pgError(INSUFFICIENT_PRIVILEGE));
      await expect(
        falha(tx, () =>
          asUser(tx, outra, (utx) =>
            utx.insert(earlyAccessRequests).values({ userId: pessoa }),
          ),
        ),
      ).rejects.toEqual(pgError(INSUFFICIENT_PRIVILEGE));
      // A pessoa comum não aprova o próprio pedido (nenhuma linha é afetada).
      const mudou = await asUser(tx, pessoa, (utx) =>
        utx
          .update(earlyAccessRequests)
          .set({ status: "approved", decidedAt: new Date() })
          .where(eq(earlyAccessRequests.userId, pessoa))
          .returning(),
      );
      expect(mudou).toHaveLength(0);
      // Admin decide o pedido de outra pessoa.
      const decidido = await asUser(tx, adm, (utx) =>
        utx
          .update(earlyAccessRequests)
          .set({ status: "denied", decidedBy: adm, decidedAt: new Date() })
          .where(eq(earlyAccessRequests.userId, pessoa))
          .returning(),
      );
      expect(decidido).toHaveLength(1);
      // Admin também não decide o próprio pedido.
      await asUser(tx, adm, (utx) =>
        utx.insert(earlyAccessRequests).values({ userId: adm }),
      );
      const proprio = await asUser(tx, adm, (utx) =>
        utx
          .update(earlyAccessRequests)
          .set({ status: "approved", decidedBy: adm, decidedAt: new Date() })
          .where(eq(earlyAccessRequests.userId, adm))
          .returning(),
      );
      expect(proprio).toHaveLength(0);
    }));

  it("códigos: só admin vê e cria; o hash precisa ser SHA-256 em hexadecimal; contagem não é editável", () =>
    inRollback(async (tx) => {
      const adm = await admin(tx);
      const comum = await createUser(tx);
      const hash = "a".repeat(64);
      const [codigo] = await asUser(tx, adm, (utx) =>
        utx
          .insert(earlyAccessCodes)
          .values({ codeHash: hash, maxUses: 3, createdBy: adm })
          .returning(),
      );
      expect(
        await asUser(tx, comum, (utx) => utx.select().from(earlyAccessCodes)),
      ).toHaveLength(0);
      await expect(
        falha(tx, () =>
          asUser(tx, comum, (utx) =>
            utx
              .insert(earlyAccessCodes)
              .values({ codeHash: "b".repeat(64), maxUses: 1 }),
          ),
        ),
      ).rejects.toEqual(pgError(INSUFFICIENT_PRIVILEGE));
      await expect(
        falha(tx, () =>
          asUser(tx, adm, (utx) =>
            utx
              .insert(earlyAccessCodes)
              .values({ codeHash: "curto", maxUses: 1 }),
          ),
        ),
      ).rejects.toEqual(pgError(CHECK_VIOLATION));
      await expect(
        falha(tx, () =>
          asUser(tx, adm, (utx) =>
            utx
              .update(earlyAccessCodes)
              .set({ usedCount: 0 })
              .where(eq(earlyAccessCodes.id, codigo!.id)),
          ),
        ),
      ).rejects.toEqual(pgError(INSUFFICIENT_PRIVILEGE));
      await asUser(tx, adm, (utx) =>
        utx
          .update(earlyAccessCodes)
          .set({ active: false })
          .where(eq(earlyAccessCodes.id, codigo!.id)),
      );
    }));

  it("auditoria: registra quem liberou, decidiu e desativou; só admin lê", () =>
    inRollback(async (tx) => {
      const adm = await admin(tx);
      const alvo = await createUser(tx);
      const comum = await createUser(tx);
      await asUser(tx, adm, (utx) =>
        utx
          .insert(earlyAccessMembers)
          .values({ userId: alvo, source: "manual", grantedBy: adm }),
      );
      const [codigo] = await asUser(tx, adm, (utx) =>
        utx
          .insert(earlyAccessCodes)
          .values({ codeHash: "c".repeat(64), maxUses: 1, createdBy: adm })
          .returning(),
      );
      await asUser(tx, adm, (utx) =>
        utx
          .update(earlyAccessCodes)
          .set({ active: false })
          .where(eq(earlyAccessCodes.id, codigo!.id)),
      );
      const linhas = await asUser(tx, adm, (utx) =>
        utx.select().from(earlyAccessAudit).orderBy(earlyAccessAudit.id),
      );
      expect(linhas.map((l) => l.action)).toEqual([
        "member_added",
        "code_created",
        "code_deactivated",
      ]);
      expect(linhas.every((l) => l.actorId === adm)).toBe(true);
      expect(
        await asUser(tx, comum, (utx) => utx.select().from(earlyAccessAudit)),
      ).toHaveLength(0);
      await expect(
        falha(tx, () =>
          asUser(tx, adm, (utx) =>
            utx.insert(earlyAccessAudit).values({ action: "forjada" }),
          ),
        ),
      ).rejects.toEqual(pgError(INSUFFICIENT_PRIVILEGE));
    }));
});
