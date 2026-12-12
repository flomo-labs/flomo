import { createHash } from "node:crypto";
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
  earlyAccessRedemptions,
  earlyAccessFeatures,
  earlyAccessMembers,
  earlyAccessRequests,
  userRoles,
} from "./schema";

// Exercita as migrations 0042 e 0043 (#449): papel de administração, decisão de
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

// Funcionalidades cadastradas por migration (ex.: `importacao`, 0048) e o
// registro de auditoria que o cadastro gera: estes testes contam linhas a
// partir de uma tabela vazia, então limpam isso dentro da transação (desfeita).
async function semFuncionalidadesDeFabrica(
  tx: Parameters<Parameters<typeof inRollback>[0]>[0],
) {
  // Apagar a funcionalidade também audita; a auditoria vai por último.
  await tx.execute(sql`delete from early_access_features`);
  await tx.execute(sql`delete from early_access_audit`);
}

// Quem já está no programa (ex.: a conta real de quem usa o ambiente) e os
// pedidos e usos de código existentes: os testes que contam membros ou
// resgates partem de zero, dentro da transação (desfeita no fim).
async function semMembros(tx: Parameters<Parameters<typeof inRollback>[0]>[0]) {
  await tx.execute(sql`delete from early_access_redemptions`);
  await tx.execute(sql`delete from early_access_requests`);
  await tx.execute(sql`delete from early_access_members`);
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
      // Quem administra lê todos os papéis (0070); o ambiente pode ter outros.
      expect(lidoAdm.map((r) => r.userId)).toContain(adm);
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
      await semFuncionalidadesDeFabrica(tx);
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
              .values({ codeHash: "curto", maxUses: 1, createdBy: adm }),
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
      await semFuncionalidadesDeFabrica(tx);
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

const sha = (code: string) => createHash("sha256").update(code).digest("hex");

async function limite(
  tx: Parameters<Parameters<typeof inRollback>[0]>[0],
  max = 100,
) {
  // O ambiente pode ter limites reais gravados: dentro da transação do teste
  // (desfeita no fim), parte-se de uma tabela vazia.
  await tx.execute(sql`delete from public.early_access_limits`);
  await tx.execute(
    sql`insert into public.early_access_limits (window_seconds, max_count) values (3600, ${max})`,
  );
}

async function resgatar(
  tx: Parameters<Parameters<typeof inRollback>[0]>[0],
  user: string,
  code: string,
) {
  const rows = await asUser(tx, user, (utx) =>
    utx.execute(sql`select app.early_access_redeem(${sha(code)}) as ok`),
  );
  return (rows[0] as { ok: boolean }).ok;
}

describe("acesso antecipado: resgate de código", () => {
  it("resgata, entra no programa, conta o uso e dá a mesma resposta para código ruim", () =>
    inRollback(async (tx) => {
      await semMembros(tx);
      await limite(tx);
      const adm = await admin(tx);
      const um = await createUser(tx);
      const dois = await createUser(tx);
      const tres = await createUser(tx);
      await tx.insert(earlyAccessCodes).values([
        { codeHash: sha("bom"), maxUses: 2, createdBy: adm },
        {
          codeHash: sha("vencido"),
          maxUses: 2,
          expiresAt: new Date(Date.now() - 1000),
        },
        { codeHash: sha("inativo"), maxUses: 2, active: false },
        { codeHash: sha("esgotado"), maxUses: 1, usedCount: 1 },
      ]);
      for (const ruim of ["inexistente", "vencido", "inativo", "esgotado"]) {
        expect(await resgatar(tx, um, ruim)).toBe(false);
      }
      expect(await tx.select().from(earlyAccessMembers)).toHaveLength(0);
      expect(await resgatar(tx, um, "bom")).toBe(true);
      expect(await resgatar(tx, um, "bom")).toBe(true); // já no programa: não gasta uso
      expect(await resgatar(tx, dois, "bom")).toBe(true);
      expect(await resgatar(tx, tres, "bom")).toBe(false); // limite de usos
      const [c] = await tx
        .select()
        .from(earlyAccessCodes)
        .where(eq(earlyAccessCodes.codeHash, sha("bom")));
      expect(c?.usedCount).toBe(2);
      expect(await tx.select().from(earlyAccessRedemptions)).toHaveLength(2);
      const membros = await tx.select().from(earlyAccessMembers);
      expect(membros.every((m) => m.source === "invite")).toBe(true);
      await tx
        .insert(earlyAccessFeatures)
        .values({ key: "nova", name: "Nova", state: "early_access" });
      expect(await habilitada(tx, um, "nova")).toBe(true);
    }));

  it("limite de tentativas: acima dele dá EA001; sem limite configurado dá EA002", () =>
    inRollback(async (tx) => {
      const pessoa = await createUser(tx);
      await tx.execute(sql`delete from public.early_access_limits`);
      await expect(falha(tx, () => resgatar(tx, pessoa, "x"))).rejects.toEqual(
        pgError("EA002"),
      );
      await limite(tx, 2);
      await resgatar(tx, pessoa, "a");
      await resgatar(tx, pessoa, "b");
      await expect(falha(tx, () => resgatar(tx, pessoa, "c"))).rejects.toEqual(
        pgError("EA001"),
      );
    }));

  it("as tabelas de limite e tentativa são fechadas ao cliente", () =>
    inRollback(async (tx) => {
      const pessoa = await createUser(tx);
      await expect(
        falha(tx, () =>
          asUser(tx, pessoa, (utx) =>
            utx.execute(sql`select * from public.early_access_attempts`),
          ),
        ),
      ).rejects.toEqual(pgError(INSUFFICIENT_PRIVILEGE));
      await expect(
        falha(tx, () =>
          asUser(tx, pessoa, (utx) =>
            utx.execute(sql`select * from public.early_access_limits`),
          ),
        ),
      ).rejects.toEqual(pgError(INSUFFICIENT_PRIVILEGE));
    }));
});

describe("acesso antecipado: ajustes da 0044", () => {
  it("resgate aceita o hash em maiúsculas e responde false para quem não tem perfil", () =>
    inRollback(async (tx) => {
      await limite(tx);
      const pessoa = await createUser(tx);
      await tx
        .insert(earlyAccessCodes)
        .values({ codeHash: sha("bom"), maxUses: 1 });
      const rows = await asUser(tx, pessoa, (utx) =>
        utx.execute(
          sql`select app.early_access_redeem(${" " + sha("bom").toUpperCase() + " "}) as ok`,
        ),
      );
      expect((rows[0] as { ok: boolean }).ok).toBe(true);
      // Sem perfil: nada de erro de chave estrangeira.
      const semPerfil = "00000000-0000-4000-8000-000000000999";
      const r = await asUser(tx, semPerfil, (utx) =>
        utx.execute(sql`select app.early_access_redeem(${sha("bom")}) as ok`),
      );
      expect((r[0] as { ok: boolean }).ok).toBe(false);
    }));

  it("e-mail sem conta deixa registro de auditoria sem o e-mail", () =>
    inRollback(async (tx) => {
      await semFuncionalidadesDeFabrica(tx);
      const adm = await admin(tx);
      await asUser(tx, adm, (utx) =>
        utx.execute(
          sql`select app.early_access_grant_by_email('ninguem@nao-existe.test')`,
        ),
      );
      const linhas = await tx.select().from(earlyAccessAudit);
      expect(linhas).toHaveLength(1);
      expect(linhas[0]).toMatchObject({
        action: "grant_by_email_no_account",
        actorId: adm,
        ref: null,
      });
    }));
});

describe("acesso antecipado: liberação por e-mail e ajustes", () => {
  it("só admin libera por e-mail; e-mail inexistente não faz nada nem avisa", () =>
    inRollback(async (tx) => {
      await semMembros(tx);
      const adm = await admin(tx);
      const alvo = await createUser(tx);
      const comum = await createUser(tx);
      const [{ email }] = (await tx.execute(
        sql`select email from auth.users where id = ${alvo}`,
      )) as unknown as { email: string }[];
      await expect(
        falha(tx, () =>
          asUser(tx, comum, (utx) =>
            utx.execute(sql`select app.early_access_grant_by_email(${email})`),
          ),
        ),
      ).rejects.toEqual(pgError(INSUFFICIENT_PRIVILEGE));
      await asUser(tx, adm, (utx) =>
        utx.execute(
          sql`select app.early_access_grant_by_email('ninguem@nao-existe.test')`,
        ),
      );
      expect(await tx.select().from(earlyAccessMembers)).toHaveLength(0);
      await asUser(tx, adm, (utx) =>
        utx.execute(
          sql`select app.early_access_grant_by_email(${email.toUpperCase()})`,
        ),
      );
      const [m] = await tx.select().from(earlyAccessMembers);
      expect(m).toMatchObject({
        userId: alvo,
        source: "manual",
        grantedBy: adm,
      });
    }));

  it("código nasce com contagem zero e o autor é quem criou; decisão consta quem decidiu", () =>
    inRollback(async (tx) => {
      const adm = await admin(tx);
      const outro = await createUser(tx);
      await expect(
        falha(tx, () =>
          asUser(tx, adm, (utx) =>
            utx.insert(earlyAccessCodes).values({
              codeHash: sha("a"),
              maxUses: 3,
              usedCount: 3,
              createdBy: adm,
            }),
          ),
        ),
      ).rejects.toEqual(pgError(INSUFFICIENT_PRIVILEGE));
      await expect(
        falha(tx, () =>
          asUser(tx, adm, (utx) =>
            utx
              .insert(earlyAccessCodes)
              .values({ codeHash: sha("b"), maxUses: 3, createdBy: outro }),
          ),
        ),
      ).rejects.toEqual(pgError(INSUFFICIENT_PRIVILEGE));
      await tx.insert(earlyAccessRequests).values({ userId: outro });
      await expect(
        falha(tx, () =>
          asUser(tx, adm, (utx) =>
            utx
              .update(earlyAccessRequests)
              .set({
                status: "approved",
                decidedBy: outro,
                decidedAt: new Date(),
              })
              .where(eq(earlyAccessRequests.userId, outro)),
          ),
        ),
      ).rejects.toEqual(pgError(INSUFFICIENT_PRIVILEGE));
    }));

  it("auditoria registra mudança de estado e não registra remoção por exclusão de conta", () =>
    inRollback(async (tx) => {
      await semFuncionalidadesDeFabrica(tx);
      const adm = await admin(tx);
      const membro = await createUser(tx);
      await asUser(tx, adm, (utx) =>
        utx.insert(earlyAccessFeatures).values({ key: "nova", name: "Nova" }),
      );
      await asUser(tx, adm, (utx) =>
        utx
          .update(earlyAccessFeatures)
          .set({ state: "all" })
          .where(eq(earlyAccessFeatures.key, "nova")),
      );
      await tx
        .insert(earlyAccessMembers)
        .values({ userId: membro, source: "manual" });
      await tx.execute(sql`delete from auth.users where id = ${membro}`);
      const linhas = await tx
        .select()
        .from(earlyAccessAudit)
        .orderBy(earlyAccessAudit.id);
      expect(linhas.map((l) => [l.action, l.ref])).toEqual([
        ["feature_created", "nova:off"],
        ["feature_state_changed", "nova:off->all"],
        ["member_added", "manual"],
      ]);
    }));
});
