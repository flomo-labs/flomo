import { eq, sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import {
  clearReportedProfile,
  listMyNotices,
  loadReportQueue,
} from "@/domain/moderation/moderation";
import type { Tx } from "./client";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";
import { createModerationRepository } from "./moderation-repository";
import {
  moderationActions,
  moderatorPermissions,
  profiles,
  reports,
  userRoles,
} from "./schema";

// Moderação de perfil denunciado (migration 0089, #817).
afterAll(closeTestDb);

const handleDe = (id: string) => `t${id.replaceAll("-", "").slice(0, 12)}`;

async function person(tx: Tx, role?: "admin" | "moderator", perm = "reports") {
  const id = await createUser(tx);
  await tx
    .update(profiles)
    .set({ handle: handleDe(id), displayName: "Nome Ruim", bio: "Bio ruim" })
    .where(eq(profiles.id, id));
  if (role) await tx.insert(userRoles).values({ userId: id, role });
  if (role === "moderator") {
    await tx
      .insert(moderatorPermissions)
      .values({ userId: id, permission: perm });
  }
  return id;
}

async function denuncia(tx: Tx, target: string) {
  const [row] = await tx
    .insert(reports)
    .values({
      reporterId: await person(tx),
      targetType: "profile",
      targetId: target,
      targetUserId: target,
      reason: "spam",
    })
    .returning({ id: reports.id });
  return row.id;
}

async function limpar(tx: Tx, mod: string, report: string, fields: string[]) {
  const [row] = await asUser(tx, mod, (utx) =>
    utx.execute<{ result: string; target_user_id: string | null }>(
      sql`select * from app.moderation_profile_clear(${report}::uuid, ${`{${fields.join(",")}}`}::text[], 'Ofensivo')`,
    ),
  );
  return row.result;
}

const perfil = async (tx: Tx, id: string) =>
  (await tx.select().from(profiles).where(eq(profiles.id, id)))[0];

// A pessoa grava no próprio perfil; devolve o SQLSTATE da recusa ou "ok". O
// savepoint deixa a transação do teste utilizável depois do erro.
async function gravar(
  tx: Tx,
  id: string,
  set: Partial<typeof profiles.$inferInsert>,
) {
  try {
    await tx.transaction((sp) =>
      asUser(sp, id, (utx) =>
        utx.update(profiles).set(set).where(eq(profiles.id, id)),
      ),
    );
    return "ok";
  } catch (error) {
    return (error as { cause?: { code?: string } }).cause?.code;
  }
}

const erroDe = (run: Promise<unknown>) =>
  run.then(
    () => "ok",
    (error: { cause?: { code?: string } }) => error.cause?.code,
  );

async function contestarEDesfazer(tx: Tx, alvo: string, outro: string) {
  const acoes = await tx
    .select()
    .from(moderationActions)
    .where(eq(moderationActions.targetUserId, alvo));
  for (const acao of acoes) {
    await asUser(tx, alvo, (utx) =>
      utx.execute(
        sql`select app.moderation_contest_submit(${acao.id}::uuid, 'Engano')`,
      ),
    );
  }
  const abertas = await asUser(tx, outro, (utx) =>
    utx.execute<{ contest_id: string; target_user_id: string }>(
      sql`select * from app.moderation_open_contests(100)`,
    ),
  );
  const minhas = abertas.filter((c) => c.target_user_id === alvo);
  expect(minhas).toHaveLength(acoes.length);
  for (const contest of minhas) {
    const [row] = await asUser(tx, outro, (utx) =>
      utx.execute<{ r: string }>(
        sql`select app.moderation_contest_review(${contest.contest_id}::uuid, 'reverse', 'Revisto') as r`,
      ),
    );
    expect(row.r).toBe("ok");
  }
}

describe("moderação de perfil", () => {
  it("limpa os campos, troca o nome de usuário, registra e avisa", () =>
    inRollback(async (tx) => {
      const alvo = await person(tx);
      const mod = await person(tx, "moderator");
      const rid = await denuncia(tx, alvo);
      expect(await limpar(tx, mod, rid, ["display_name", "handle"])).toBe("ok");

      const depois = await perfil(tx, alvo);
      expect(depois.displayName).toBeNull();
      expect(depois.bio).toBe("Bio ruim");
      expect(depois.handle).toMatch(/^u_[0-9a-f]{12}$/);
      const [report] = await tx
        .select()
        .from(reports)
        .where(eq(reports.id, rid));
      expect(report.status).toBe("resolved");

      const acoes = await tx
        .select()
        .from(moderationActions)
        .where(eq(moderationActions.targetUserId, alvo));
      expect(acoes.map((a) => a.action).sort()).toEqual([
        "clear_display_name",
        "reset_handle",
      ]);
      const avisos = await asUser(tx, alvo, (utx) =>
        utx.execute(sql`select * from app.my_moderation_notices()`),
      );
      expect(avisos).toHaveLength(2);
      const tirados = await asUser(tx, alvo, (utx) =>
        utx.execute<{ previous_value: string }>(
          sql`select * from app.moderation_profile_removals(array[${acoes[0].id}, ${acoes[1].id}]::uuid[])`,
        ),
      );
      expect(tirados.map((t) => t.previous_value).sort()).toEqual(
        ["Nome Ruim", handleDe(alvo)].sort(),
      );
      // Outra pessoa não lê o que foi tirado.
      const alheio = await asUser(tx, await person(tx), (utx) =>
        utx.execute(
          sql`select * from app.moderation_profile_removals(array[${acoes[0].id}]::uuid[])`,
        ),
      );
      expect(alheio).toHaveLength(0);
    }));

  it("a pessoa não grava o mesmo valor de novo, mas pode escrever outro", () =>
    inRollback(async (tx) => {
      const alvo = await person(tx);
      const mod = await person(tx, "moderator");
      const fields = ["display_name", "bio", "handle"];
      expect(await limpar(tx, mod, await denuncia(tx, alvo), fields)).toBe(
        "ok",
      );
      expect(await gravar(tx, alvo, { displayName: " nome ruim " })).toBe(
        "MD001",
      );
      expect(await gravar(tx, alvo, { bio: "BIO RUIM" })).toBe("MD001");
      const antigo = handleDe(alvo);
      const variante = `${antigo.slice(0, 3)}_${antigo.slice(3)}`;
      expect(await gravar(tx, alvo, { handle: variante })).toBe("MD001");
      expect(await gravar(tx, alvo, { bio: "Outra bio" })).toBe("ok");
    }));

  it("desfazer pela contestação devolve os valores e libera a gravação", () =>
    inRollback(async (tx) => {
      const alvo = await person(tx);
      const mod = await person(tx, "moderator");
      const outro = await person(tx, "moderator");
      const fields = ["display_name", "bio", "handle"];
      expect(await limpar(tx, mod, await denuncia(tx, alvo), fields)).toBe(
        "ok",
      );
      await contestarEDesfazer(tx, alvo, outro);
      expect(await perfil(tx, alvo)).toMatchObject({
        displayName: "Nome Ruim",
        bio: "Bio ruim",
        handle: handleDe(alvo),
      });
      expect(await gravar(tx, alvo, { bio: "x" })).toBe("ok");
      expect(await gravar(tx, alvo, { bio: "Bio ruim" })).toBe("ok");
    }));

  it("limpa o perfil de conta suspensa", () =>
    inRollback(async (tx) => {
      const alvo = await person(tx);
      const mod = await person(tx, "moderator");
      const sanciona = await person(tx, "moderator", "sanctions");
      await asUser(tx, sanciona, (utx) =>
        utx.execute(
          sql`select app.moderation_sanction_apply(${alvo}::uuid, 'suspend', 7, 'Motivo')`,
        ),
      );
      expect(await gravar(tx, alvo, { bio: "nova" })).toBe("SN001");
      expect(await limpar(tx, mod, await denuncia(tx, alvo), ["bio"])).toBe(
        "ok",
      );
      expect((await perfil(tx, alvo)).bio).toBeNull();
    }));

  it("o repositório leva a bio à fila e o valor tirado ao aviso", () =>
    inRollback(async (tx) => {
      const alvo = await person(tx);
      const mod = await person(tx, "moderator");
      const reportId = await denuncia(tx, alvo);
      const deps = (utx: Tx) => ({
        moderation: createModerationRepository(utx),
      });
      const fila = await asUser(tx, mod, (utx) =>
        loadReportQueue(deps(utx), 100),
      );
      expect(
        fila.ok && fila.value.reports.find((r) => r.id === reportId),
      ).toMatchObject({ targetBio: "Bio ruim" });
      const result = await asUser(tx, mod, (utx) =>
        clearReportedProfile(deps(utx), {
          reportId,
          fields: ["bio"],
          reason: "Ofensivo",
        }),
      );
      expect(result).toEqual({ ok: true, value: { avatarOwnerId: null } });
      const [aviso] = await asUser(tx, alvo, (utx) => listMyNotices(deps(utx)));
      expect(aviso).toMatchObject({
        action: "clear_bio",
        comment: null,
        removed: { field: "bio", value: "Bio ruim" },
      });
    }));

  it("recusa quem não pode e o que não se aplica", () =>
    inRollback(async (tx) => {
      const alvo = await person(tx);
      const mod = await person(tx, "moderator");
      const admin = await person(tx, "admin");
      const rid = await denuncia(tx, alvo);
      const semPermissao = await person(tx, "moderator", "sanctions");
      expect(
        await erroDe(
          tx.transaction((sp) => limpar(sp, semPermissao, rid, ["bio"])),
        ),
      ).toBe("42501");
      expect(
        await erroDe(tx.transaction((sp) => limpar(sp, mod, rid, ["email"]))),
      ).toBe("22023");
      expect(await limpar(tx, mod, await denuncia(tx, mod), ["bio"])).toBe(
        "self",
      );
      expect(await limpar(tx, mod, await denuncia(tx, admin), ["bio"])).toBe(
        "protected",
      );
      expect(await limpar(tx, mod, rid, ["avatar"])).toBe("nothing_to_clear");
      expect(await limpar(tx, mod, rid, ["bio", "avatar"])).toBe("ok");
      expect(await limpar(tx, mod, rid, ["bio"])).toBe("already_handled");
    }));
});
