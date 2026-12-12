import { eq, sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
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
  moderatorPermissions,
  moderationContests,
  profiles,
  reports,
  titles,
  userRoles,
} from "./schema";

// Aviso e contestação (migration 0072, #799): quem vê o aviso, uma contestação
// por ação, quem decide e o que a decisão desfaz. Filtra pelos ids criados:
// o flomo-dev tem dados reais.
afterAll(closeTestDb);

async function person(tx: Tx, role?: "admin" | "moderator") {
  const id = await createUser(tx, { full_name: "Pessoa de Teste" });
  await tx
    .update(profiles)
    .set({ handle: `t${id.replaceAll("-", "").slice(0, 12)}` })
    .where(eq(profiles.id, id));
  if (role) await tx.insert(userRoles).values({ userId: id, role });
  if (role === "moderator") {
    await tx
      .insert(moderatorPermissions)
      .values({ userId: id, permission: "reports" });
  }
  return id;
}

async function call<
  T extends Record<string, unknown> = Record<string, unknown>,
>(tx: Tx, userId: string, query: ReturnType<typeof sql>) {
  return asUser(tx, userId, async (utx) => utx.execute<T>(query));
}

// Autor com um comentário já moderado por `mod` com a ação dada.
async function cenario(tx: Tx, action = "hide") {
  const autor = await person(tx);
  const denunciante = await person(tx);
  const mod = await person(tx, "moderator");
  const [title] = await tx
    .insert(titles)
    .values({ mediaType: "tv", originalTitle: "Série" })
    .returning({ id: titles.id });
  const [c] = await tx
    .insert(comments)
    .values({ userId: autor, titleId: title.id, body: "oi" })
    .returning({ id: comments.id });
  const [r] = await tx
    .insert(reports)
    .values({
      reporterId: denunciante,
      targetType: "comment",
      targetId: c.id,
      targetUserId: autor,
      reason: "spam",
    })
    .returning({ id: reports.id });
  const [res] = await call<{ r: string }>(
    tx,
    mod,
    sql`select app.moderation_act(${r.id}::uuid, ${action}, 'Motivo da moderação') as r`,
  );
  expect(res.r).toBe("ok");
  const [notice] = await call<{ action_id: string }>(
    tx,
    autor,
    sql`select action_id from app.my_moderation_notices()`,
  );
  return { autor, mod, c: c.id, actionId: notice.action_id };
}

const submit = (tx: Tx, user: string, actionId: string, message = "Engano") =>
  call<{ r: string }>(
    tx,
    user,
    sql`select app.moderation_contest_submit(${actionId}::uuid, ${message}) as r`,
  ).then((rows) => rows[0].r);

const review = (
  tx: Tx,
  user: string,
  contestId: string,
  decision: string,
  reason = "Revisado",
) =>
  call<{ r: string }>(
    tx,
    user,
    sql`select app.moderation_contest_review(${contestId}::uuid, ${decision}, ${reason}) as r`,
  ).then((rows) => rows[0].r);

const contestOf = async (tx: Tx, actionId: string) =>
  (
    await tx
      .select()
      .from(moderationContests)
      .where(eq(moderationContests.actionId, actionId))
  )[0];

describe("aviso a quem foi moderado", () => {
  it("mostra à pessoa a ação, o motivo e o próprio comentário, e só a ela", () =>
    inRollback(async (tx) => {
      const { autor, actionId, mod } = await cenario(tx);
      const rows = await call<Record<string, unknown>>(
        tx,
        autor,
        sql`select * from app.my_moderation_notices()`,
      );
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        action_id: actionId,
        action: "hide",
        reason: "Motivo da moderação",
        comment_body: "oi",
        contest_id: null,
      });
      // Nunca quem agiu nem quem denunciou.
      expect(Object.keys(rows[0])).not.toContain("actor_id");
      const outros = await call(
        tx,
        mod,
        sql`select * from app.my_moderation_notices()`,
      );
      expect(outros).toHaveLength(0);
    }));

  it("dispensar uma denúncia não gera aviso", () =>
    inRollback(async (tx) => {
      const { autor, mod, c } = await cenario(tx, "hide");
      const denunciante = await person(tx);
      const [r] = await tx
        .insert(reports)
        .values({
          reporterId: denunciante,
          targetType: "profile",
          targetId: autor,
          targetUserId: autor,
          reason: "spam",
        })
        .returning({ id: reports.id });
      await call(
        tx,
        mod,
        sql`select app.moderation_act(${r.id}::uuid, 'dismiss', 'Sem problema')`,
      );
      const rows = await call(
        tx,
        autor,
        sql`select * from app.my_moderation_notices()`,
      );
      expect(rows).toHaveLength(1);
      expect(c).toBeTruthy();
    }));

  it("conta os avisos novos e zera ao abrir", () =>
    inRollback(async (tx) => {
      const { autor } = await cenario(tx);
      const antes = await call<{ total: number; unseen: number }>(
        tx,
        autor,
        sql`select * from app.moderation_notice_summary()`,
      );
      expect(antes[0]).toEqual({ total: 1, unseen: 1 });
      await call(tx, autor, sql`select app.moderation_notices_mark_seen()`);
      const depois = await call<{ total: number; unseen: number }>(
        tx,
        autor,
        sql`select * from app.moderation_notice_summary()`,
      );
      expect(depois[0]).toEqual({ total: 1, unseen: 0 });
    }));
});

describe("contestação", () => {
  it("a pessoa contesta uma vez por ação; outra pessoa não contesta", () =>
    inRollback(async (tx) => {
      const { autor, actionId } = await cenario(tx);
      const estranha = await person(tx);
      expect(await submit(tx, estranha, actionId)).toBe("not_found");
      expect(await submit(tx, autor, actionId)).toBe("ok");
      expect(await submit(tx, autor, actionId, "De novo")).toBe(
        "already_contested",
      );
      expect((await contestOf(tx, actionId)).message).toBe("Engano");
    }));

  it("recusa mensagem vazia", () =>
    inRollback(async (tx) => {
      const { autor, actionId } = await cenario(tx);
      await expect(submit(tx, autor, actionId, "   ")).rejects.toMatchObject({
        cause: { code: "22023" },
      });
    }));

  it("a pessoa lê só a própria contestação; moderador lê todas", () =>
    inRollback(async (tx) => {
      const { autor, actionId, mod } = await cenario(tx);
      await submit(tx, autor, actionId);
      const outra = await person(tx);
      await expectNoAccess(() =>
        asUser(tx, outra, (utx) =>
          utx
            .select()
            .from(moderationContests)
            .where(eq(moderationContests.actionId, actionId)),
        ),
      );
      const minha = await asUser(tx, autor, (utx) =>
        utx
          .select()
          .from(moderationContests)
          .where(eq(moderationContests.actionId, actionId)),
      );
      expect(minha).toHaveLength(1);
      const dele = await asUser(tx, mod, (utx) =>
        utx
          .select()
          .from(moderationContests)
          .where(eq(moderationContests.actionId, actionId)),
      );
      expect(dele).toHaveLength(1);
    }));
});

describe("decisão da contestação", () => {
  it("outra pessoa desfaz: o comentário volta e o autor vê a decisão", () =>
    inRollback(async (tx) => {
      const { autor, actionId, c } = await cenario(tx);
      await submit(tx, autor, actionId);
      const outro = await person(tx, "moderator");
      const [k] = await call<{ contest_id: string }>(
        tx,
        outro,
        sql`select contest_id from app.moderation_open_contests(100) where action_id = ${actionId}::uuid`,
      );
      expect(
        await review(tx, outro, k.contest_id, "reverse", "Foi engano"),
      ).toBe("ok");
      const [row] = await tx.select().from(comments).where(eq(comments.id, c));
      expect(row.moderationStatus).toBe("published");
      const [aviso] = await call<Record<string, unknown>>(
        tx,
        autor,
        sql`select * from app.my_moderation_notices()`,
      );
      expect(aviso).toMatchObject({
        contest_status: "reversed",
        contest_review_reason: "Foi engano",
      });
      expect(await review(tx, outro, k.contest_id, "uphold")).toBe(
        "already_reviewed",
      );
    }));

  it("manter a ação deixa o comentário como estava", () =>
    inRollback(async (tx) => {
      const { autor, actionId, c } = await cenario(tx, "remove");
      await submit(tx, autor, actionId);
      const outro = await person(tx, "moderator");
      const [k] = await call<{ contest_id: string }>(
        tx,
        outro,
        sql`select contest_id from app.moderation_open_contests(100) where action_id = ${actionId}::uuid`,
      );
      expect(await review(tx, outro, k.contest_id, "uphold")).toBe("ok");
      const [row] = await tx.select().from(comments).where(eq(comments.id, c));
      expect(row.moderationStatus).toBe("removed");
      expect((await contestOf(tx, actionId)).status).toBe("upheld");
    }));

  it("desfazer o spoiler da moderação tira a marca", () =>
    inRollback(async (tx) => {
      const { autor, actionId, c } = await cenario(tx, "mark_spoiler");
      await submit(tx, autor, actionId);
      const outro = await person(tx, "admin");
      const [k] = await call<{ contest_id: string }>(
        tx,
        outro,
        sql`select contest_id from app.moderation_open_contests(100) where action_id = ${actionId}::uuid`,
      );
      expect(await review(tx, outro, k.contest_id, "reverse")).toBe("ok");
      const [row] = await tx.select().from(comments).where(eq(comments.id, c));
      expect(row).toMatchObject({
        containsSpoilers: false,
        spoilerByModeration: false,
      });
    }));

  it("quem agiu não decide; sem permissão não decide; motivo é obrigatório", () =>
    inRollback(async (tx) => {
      const { autor, actionId, mod } = await cenario(tx);
      await submit(tx, autor, actionId);
      const k = await contestOf(tx, actionId);
      expect(await review(tx, mod, k.id, "reverse")).toBe("same_actor");
      const semPermissao = await person(tx);
      await expect(
        review(tx, semPermissao, k.id, "reverse"),
      ).rejects.toMatchObject({ cause: { code: "42501" } });
      const outro = await person(tx, "moderator");
      await expect(
        review(tx, outro, k.id, "reverse", " "),
      ).rejects.toMatchObject({
        cause: { code: "22023" },
      });
      await expect(review(tx, outro, k.id, "talvez")).rejects.toMatchObject({
        cause: { code: "22023" },
      });
      expect((await contestOf(tx, actionId)).status).toBe("open");
    }));

  it("moderador que não é admin não decide contestação de admin", () =>
    inRollback(async (tx) => {
      const { autor, actionId } = await cenario(tx);
      await tx.insert(userRoles).values({ userId: autor, role: "admin" });
      await submit(tx, autor, actionId);
      const k = await contestOf(tx, actionId);
      const outro = await person(tx, "moderator");
      expect(await review(tx, outro, k.id, "reverse")).toBe("protected");
    }));
});

describe("repositório do aviso e da contestação", () => {
  it("lista o aviso, contesta, decide e devolve a resposta à pessoa", () =>
    inRollback(async (tx) => {
      const { autor, actionId, c } = await cenario(tx);
      const outro = await person(tx, "moderator");

      const resumo = await asUser(tx, autor, (utx) =>
        createModerationRepository(utx).noticeSummary(),
      );
      expect(resumo).toEqual({ total: 1, unseen: 1 });

      const submitted = await asUser(tx, autor, (utx) =>
        createModerationRepository(utx).submitContest(actionId, "Engano"),
      );
      expect(submitted).toBe("ok");

      const abertas = await asUser(tx, outro, (utx) =>
        createModerationRepository(utx).listOpenContests(100),
      );
      expect(abertas).not.toBe("forbidden");
      const dela = (abertas as Exclude<typeof abertas, "forbidden">).find(
        (k) => k.comment?.id === c,
      );
      expect(dela).toMatchObject({
        message: "Engano",
        action: "hide",
        actionReason: "Motivo da moderação",
        targetUserId: autor,
      });

      const semPermissao = await person(tx);
      expect(
        await asUser(tx, semPermissao, (utx) =>
          createModerationRepository(utx).listOpenContests(100),
        ),
      ).toBe("forbidden");

      expect(
        await asUser(tx, outro, (utx) =>
          createModerationRepository(utx).reviewContest(
            dela!.id,
            "reverse",
            "Foi engano",
          ),
        ),
      ).toBe("ok");

      const [aviso] = await asUser(tx, autor, (utx) =>
        createModerationRepository(utx).listMyNotices(),
      );
      expect(aviso.contest).toMatchObject({
        status: "reversed",
        reviewReason: "Foi engano",
      });
      expect(aviso.comment?.body).toBe("oi");
    }));
});
