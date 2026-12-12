import { eq, inArray, sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { actOnReport, loadReportQueue } from "@/domain/moderation/moderation";
import type { Tx } from "./client";
import {
  asUser,
  closeTestDb,
  createUser,
  expectNoAccess,
  inRollback,
} from "./integration-test-utils";
import { createModerationRepository } from "./moderation-repository";
import {
  comments,
  moderationActions,
  moderatorPermissions,
  profiles,
  reports,
  titles,
  userRoles,
} from "./schema";

// Ações do moderador (migration 0071, #797): permissão, autoajuda, proteção de
// admin, resolução das denúncias, registro e spoiler da moderação.
afterAll(closeTestDb);

const deps = (tx: Tx) => ({ moderation: createModerationRepository(tx) });

async function person(
  tx: Tx,
  role?: "admin" | "moderator",
  permissions: string[] = ["reports"],
) {
  const id = await createUser(tx, { full_name: "Pessoa de Teste" });
  await tx
    .update(profiles)
    .set({ handle: `t${id.replaceAll("-", "").slice(0, 12)}` })
    .where(eq(profiles.id, id));
  if (role) await tx.insert(userRoles).values({ userId: id, role });
  if (role === "moderator") {
    for (const permission of permissions) {
      await tx.insert(moderatorPermissions).values({ userId: id, permission });
    }
  }
  return id;
}

async function commentBy(tx: Tx, userId: string) {
  const [title] = await tx
    .insert(titles)
    .values({ mediaType: "tv", originalTitle: "Série" })
    .returning({ id: titles.id });
  const [row] = await tx
    .insert(comments)
    .values({ userId, titleId: title.id, body: "oi" })
    .returning({ id: comments.id });
  return row.id;
}

async function denuncia(
  tx: Tx,
  reporterId: string,
  target: { type: "comment" | "profile"; id: string; userId: string },
) {
  const [row] = await tx
    .insert(reports)
    .values({
      reporterId,
      targetType: target.type,
      targetId: target.id,
      targetUserId: target.userId,
      reason: "spam",
    })
    .returning({ id: reports.id });
  return row.id;
}

async function cenario(tx: Tx) {
  const autor = await person(tx);
  const denunciante = await person(tx);
  const mod = await person(tx, "moderator");
  const c = await commentBy(tx, autor);
  const rid = await denuncia(tx, denunciante, {
    type: "comment",
    id: c,
    userId: autor,
  });
  return { autor, denunciante, mod, c, rid };
}

const agir = (
  tx: Tx,
  userId: string,
  reportId: string,
  action: string,
  reason = "Motivo",
) =>
  asUser(tx, userId, (utx) =>
    actOnReport(deps(utx), { reportId, action, reason }),
  );

const statusDe = async (tx: Tx, id: string) =>
  (await tx.select().from(comments).where(eq(comments.id, id)))[0];

describe("ações do moderador", () => {
  it("ocultar tira o comentário dos outros, resolve a denúncia e registra a ação", () =>
    inRollback(async (tx) => {
      const { autor, denunciante, mod, c, rid } = await cenario(tx);
      const outra = await denuncia(tx, await person(tx), {
        type: "comment",
        id: c,
        userId: autor,
      });
      expect(await agir(tx, mod, rid, "hide", " Assédio ")).toEqual({
        ok: true,
        value: {},
      });
      expect((await statusDe(tx, c)).moderationStatus).toBe("hidden");
      // Todas as denúncias abertas do mesmo alvo foram resolvidas.
      const rs = await tx
        .select()
        .from(reports)
        .where(inArray(reports.id, [rid, outra]));
      expect(rs).toHaveLength(2);
      expect(rs.every((r) => r.status === "resolved")).toBe(true);
      const [acao] = await tx
        .select()
        .from(moderationActions)
        .where(eq(moderationActions.reportId, rid));
      expect(acao).toMatchObject({
        reportId: rid,
        actorId: mod,
        actorRole: "moderator",
        permission: "reports",
        action: "hide",
        targetType: "comment",
        targetId: c,
        targetUserId: autor,
        reason: "Assédio",
      });
      // Quem denunciou não vê mais o comentário.
      const visto = await asUser(tx, denunciante, (utx) =>
        utx.select().from(comments).where(eq(comments.id, c)),
      );
      expect(visto).toHaveLength(0);
    }));

  it("remover é definitivo: não volta a oculto nem recebe spoiler", () =>
    inRollback(async (tx) => {
      const { autor, mod, c, rid } = await cenario(tx);
      expect(await agir(tx, mod, rid, "remove")).toMatchObject({ ok: true });
      expect((await statusDe(tx, c)).moderationStatus).toBe("removed");
      const r2 = await denuncia(tx, await person(tx), {
        type: "comment",
        id: c,
        userId: autor,
      });
      expect(await agir(tx, mod, r2, "hide")).toMatchObject({
        ok: false,
        error: { code: "CONFLICT" },
      });
      expect(await agir(tx, mod, r2, "mark_spoiler")).toMatchObject({
        ok: false,
        error: { code: "CONFLICT" },
      });
      expect((await statusDe(tx, c)).moderationStatus).toBe("removed");
    }));

  it("marcar spoiler não conta como edição e o autor não consegue tirar", () =>
    inRollback(async (tx) => {
      const { autor, mod, c, rid } = await cenario(tx);
      await tx.execute(
        sql`update public.comments set updated_at = created_at - interval '1 day' where id = ${c}`,
      );
      const antes = (await statusDe(tx, c)).updatedAt;
      expect(await agir(tx, mod, rid, "mark_spoiler")).toMatchObject({
        ok: true,
      });
      const depois = await statusDe(tx, c);
      expect(depois).toMatchObject({
        containsSpoilers: true,
        spoilerByModeration: true,
        moderationStatus: "published",
      });
      expect(depois.updatedAt).toEqual(antes);
      // O autor segue editando o texto, mas não tira o spoiler nem mexe no
      // marcador da moderação.
      await asUser(tx, autor, (utx) =>
        utx
          .update(comments)
          .set({ body: "novo texto" })
          .where(eq(comments.id, c)),
      );
      for (const set of [
        sql`contains_spoilers = false`,
        sql`spoiler_by_moderation = false`,
      ]) {
        await expect(
          tx.transaction(async (sp) => {
            await asUser(sp, autor, (utx) =>
              utx.execute(
                sql`update public.comments set ${set} where id = ${c}`,
              ),
            );
          }),
        ).rejects.toMatchObject({ cause: { code: "42501" } });
      }
    }));

  it("dispensar só encerra a denúncia, sem mexer no comentário", () =>
    inRollback(async (tx) => {
      const { mod, c, rid } = await cenario(tx);
      expect(await agir(tx, mod, rid, "dismiss")).toMatchObject({ ok: true });
      expect((await statusDe(tx, c)).moderationStatus).toBe("published");
      expect(
        (await tx.select().from(reports).where(eq(reports.id, rid)))[0].status,
      ).toBe("dismissed");
    }));

  it("perfil só aceita dispensar", () =>
    inRollback(async (tx) => {
      const alvo = await person(tx);
      const mod = await person(tx, "moderator");
      const rid = await denuncia(tx, await person(tx), {
        type: "profile",
        id: alvo,
        userId: alvo,
      });
      expect(await agir(tx, mod, rid, "remove")).toMatchObject({
        ok: false,
        error: { code: "NOT_APPLICABLE" },
      });
      expect(await agir(tx, mod, rid, "dismiss")).toMatchObject({ ok: true });
    }));

  it("sem a permissão reports, ninguém age (nem moderador de outra permissão)", () =>
    inRollback(async (tx) => {
      const { c, rid } = await cenario(tx);
      const curador = await person(tx, "moderator", ["curation"]);
      const comum = await person(tx);
      for (const u of [curador, comum]) {
        expect(await agir(tx, u, rid, "hide")).toMatchObject({
          ok: false,
          error: { code: "FORBIDDEN" },
        });
        expect(
          await asUser(tx, u, (utx) => loadReportQueue(deps(utx))),
        ).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
      }
      expect((await statusDe(tx, c)).moderationStatus).toBe("published");
      expect(
        await tx
          .select()
          .from(moderationActions)
          .where(eq(moderationActions.reportId, rid)),
      ).toHaveLength(0);
    }));

  it("ninguém modera a si mesmo, e moderador não age sobre admin", () =>
    inRollback(async (tx) => {
      const mod = await person(tx, "moderator");
      const adm = await person(tx, "admin");
      const outroAdm = await person(tx, "admin");
      const denunciante = await person(tx);
      const cMod = await commentBy(tx, mod);
      const rMod = await denuncia(tx, denunciante, {
        type: "comment",
        id: cMod,
        userId: mod,
      });
      expect(await agir(tx, mod, rMod, "dismiss")).toMatchObject({
        ok: false,
        error: { code: "CANNOT_MODERATE_SELF" },
      });
      const cAdm = await commentBy(tx, adm);
      const rAdm = await denuncia(tx, denunciante, {
        type: "comment",
        id: cAdm,
        userId: adm,
      });
      expect(await agir(tx, mod, rAdm, "hide")).toMatchObject({
        ok: false,
        error: { code: "PROTECTED_TARGET" },
      });
      expect(await agir(tx, adm, rAdm, "hide")).toMatchObject({
        ok: false,
        error: { code: "CANNOT_MODERATE_SELF" },
      });
      // Admin age sobre outro admin e fica registrado com o cargo.
      expect(await agir(tx, outroAdm, rAdm, "hide")).toMatchObject({
        ok: true,
      });
      const [acao] = await tx
        .select()
        .from(moderationActions)
        .where(eq(moderationActions.reportId, rAdm));
      expect(acao).toMatchObject({ actorRole: "admin", permission: "reports" });
    }));

  it("denúncia tratada, inexistente ou sem comentário", () =>
    inRollback(async (tx) => {
      const { autor, mod, c, rid } = await cenario(tx);
      expect(await agir(tx, mod, rid, "dismiss")).toMatchObject({ ok: true });
      expect(await agir(tx, mod, rid, "hide")).toMatchObject({
        error: { code: "ALREADY_HANDLED" },
      });
      expect(
        await agir(tx, mod, "00000000-0000-4000-8000-000000000000", "hide"),
      ).toMatchObject({ error: { code: "NOT_FOUND" } });
      await tx.delete(comments).where(eq(comments.id, c));
      const r2 = await denuncia(tx, await person(tx), {
        type: "comment",
        id: c,
        userId: autor,
      });
      expect(await agir(tx, mod, r2, "hide")).toMatchObject({
        error: { code: "TARGET_GONE" },
      });
      expect(await agir(tx, mod, r2, "dismiss")).toMatchObject({ ok: true });
    }));

  it("entrada inválida: ação desconhecida e motivo vazio ou longo", () =>
    inRollback(async (tx) => {
      const { mod, rid } = await cenario(tx);
      for (const [action, reason] of [
        ["banir", "x"],
        ["hide", "   "],
        ["hide", "a".repeat(501)],
      ]) {
        expect(await agir(tx, mod, rid, action, reason)).toMatchObject({
          ok: false,
          error: { code: "INVALID_INPUT" },
        });
      }
      // A função também recusa direto, sem passar pelo caso de uso.
      await expect(
        tx.transaction((sp) =>
          asUser(sp, mod, (utx) =>
            utx.execute(
              sql`select app.moderation_act(${rid}::uuid, 'hide', '')`,
            ),
          ),
        ),
      ).rejects.toMatchObject({ cause: { code: "22023" } });
    }));

  it("o cliente não grava nem lê as ações sem a permissão", () =>
    inRollback(async (tx) => {
      const { mod, rid } = await cenario(tx);
      await agir(tx, mod, rid, "dismiss");
      const comum = await person(tx);
      expect(
        await asUser(tx, comum, (utx) => utx.select().from(moderationActions)),
      ).toHaveLength(0);
      expect(
        await asUser(tx, mod, (utx) =>
          utx
            .select()
            .from(moderationActions)
            .where(eq(moderationActions.reportId, rid)),
        ),
      ).toHaveLength(1);
      await expectNoAccess(() =>
        tx.transaction((sp) =>
          asUser(sp, mod, (utx) =>
            utx.execute(
              sql`insert into public.moderation_actions (report_id, actor_id, actor_role, permission, action, target_type, target_id, target_user_id, reason)
                  values (${rid}, ${mod}, 'moderator', 'reports', 'hide', 'comment', ${rid}, ${mod}, 'x') returning id`,
            ),
          ),
        ),
      );
    }));
});

describe("fila de denúncias", () => {
  it("lista abertas, as mais antigas primeiro, com conteúdo e pessoa", () =>
    inRollback(async (tx) => {
      const { autor, mod, c, rid } = await cenario(tx);
      const alvo = await person(tx);
      const rPerfil = await denuncia(tx, await person(tx), {
        type: "profile",
        id: alvo,
        userId: alvo,
      });
      await tx.execute(
        sql`update public.reports set created_at = now() - interval '1 hour' where id = ${rPerfil}`,
      );
      const res = await asUser(tx, mod, (utx) =>
        loadReportQueue(deps(utx), 100),
      );
      expect(res.ok).toBe(true);
      if (!res.ok) return;
      const meus = res.value.reports.filter((r) =>
        [rPerfil, rid].includes(r.id),
      );
      expect(meus.map((r) => r.id)).toEqual([rPerfil, rid]);
      const [perfil, comentario] = meus;
      expect(perfil.comment).toBeNull();
      expect(perfil.targetProfile?.handle).toMatch(/^t/);
      expect(comentario.comment).toMatchObject({
        id: c,
        body: "oi",
        moderationStatus: "published",
      });
      expect(comentario.targetUserId).toBe(autor);
      // Resolvida sai da fila.
      await agir(tx, mod, rid, "dismiss");
      const depois = await asUser(tx, mod, (utx) =>
        loadReportQueue(deps(utx), 100),
      );
      expect(
        depois.ok &&
          depois.value.reports
            .map((r) => r.id)
            .filter((id) => [rPerfil, rid].includes(id)),
      ).toEqual([rPerfil]);
    }));
});
