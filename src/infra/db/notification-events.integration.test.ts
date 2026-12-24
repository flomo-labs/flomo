import { and, eq, sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import type { Tx } from "./client";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";
import {
  accountPrivacy,
  blocks,
  commentLikes,
  comments,
  follows,
  moderatorPermissions,
  notifications,
  profiles,
  reports,
  titles,
  userRoles,
} from "./schema";

// Eventos que geram notificação (migration 0075, #824): seguir, aceitar,
// curtida em comentário (agrupada), aviso e sanção da moderação e retorno a quem
// denunciou. Filtra pelos ids criados: o flomo-dev tem dados reais.
afterAll(closeTestDb);

async function person(
  tx: Tx,
  opts: { isPrivate?: boolean; role?: "admin" | "moderator" } = {},
) {
  const id = await createUser(tx, { full_name: "Pessoa de Teste" });
  await tx
    .update(profiles)
    .set({
      handle: `t${id.replaceAll("-", "").slice(0, 12)}`,
      isPrivate: opts.isPrivate ?? false,
    })
    .where(eq(profiles.id, id));
  if (opts.role)
    await tx.insert(userRoles).values({ userId: id, role: opts.role });
  if (opts.role === "moderator") {
    await tx.insert(moderatorPermissions).values([
      { userId: id, permission: "reports" },
      { userId: id, permission: "sanctions" },
    ]);
  }
  return id;
}

const of = (tx: Tx, user: string) =>
  tx.select().from(notifications).where(eq(notifications.userId, user));

async function follow(tx: Tx, follower: string, followee: string) {
  await asUser(tx, follower, (utx) =>
    utx.insert(follows).values({ followerId: follower, followeeId: followee }),
  );
}

async function comment(tx: Tx, author: string) {
  const [t] = await tx
    .insert(titles)
    .values({ mediaType: "movie", originalTitle: "Filme" })
    .returning({ id: titles.id });
  const [c] = await tx
    .insert(comments)
    .values({ userId: author, titleId: t.id, body: "oi" })
    .returning({ id: comments.id });
  return c.id;
}

const shareLikes = (tx: Tx, user: string, v: boolean) =>
  tx.insert(accountPrivacy).values({ userId: user, shareLikes: v });

describe("notificações: seguir", () => {
  it("perfil público: novo seguidor; deixar de seguir tira o aviso não lido", async () => {
    await inRollback(async (tx) => {
      const dono = await person(tx);
      const a = await person(tx);
      await follow(tx, a, dono);
      const [n] = await of(tx, dono);
      expect(n.type).toBe("new_follower");
      expect(n.actorId).toBe(a);
      await tx.delete(follows).where(eq(follows.followerId, a));
      expect(await of(tx, dono)).toHaveLength(0);
    });
  });

  it("perfil privado: pedido; aceitar avisa quem pediu e marca o pedido como lido; recusar/cancelar apaga o aviso", async () => {
    await inRollback(async (tx) => {
      const dono = await person(tx, { isPrivate: true });
      const a = await person(tx);
      const b = await person(tx);
      await follow(tx, a, dono);
      await follow(tx, b, dono);
      expect((await of(tx, dono)).map((n) => n.type)).toEqual([
        "follow_request",
        "follow_request",
      ]);
      await asUser(tx, dono, (utx) =>
        utx
          .update(follows)
          .set({ status: "accepted" })
          .where(eq(follows.followerId, a)),
      );
      const pedidoA = (await of(tx, dono)).find((n) => n.actorId === a);
      expect(pedidoA?.readAt).not.toBeNull();
      const [aceito] = await of(tx, a);
      expect(aceito.type).toBe("follow_accepted");
      expect(aceito.actorId).toBe(dono);
      // pedido de b cancelado: some
      await tx.delete(follows).where(eq(follows.followerId, b));
      expect((await of(tx, dono)).filter((n) => n.actorId === b)).toHaveLength(
        0,
      );
    });
  });

  it("perfil privado que vira público aceita os pedidos e avisa quem pediu", async () => {
    await inRollback(async (tx) => {
      const dono = await person(tx, { isPrivate: true });
      const a = await person(tx);
      await follow(tx, a, dono);
      await tx
        .update(profiles)
        .set({ isPrivate: false })
        .where(eq(profiles.id, dono));
      expect((await of(tx, a)).map((n) => n.type)).toEqual(["follow_accepted"]);
    });
  });
});

describe("notificações: curtida em comentário", () => {
  it("agrupa por comentário, ignora a própria curtida e retira ao descurtir", async () => {
    await inRollback(async (tx) => {
      const autor = await person(tx);
      const a = await person(tx);
      const b = await person(tx);
      for (const u of [autor, a, b]) await shareLikes(tx, u, true);
      const c = await comment(tx, autor);
      await tx.insert(commentLikes).values({ commentId: c, userId: autor });
      expect(await of(tx, autor)).toHaveLength(0);
      await tx.insert(commentLikes).values({ commentId: c, userId: a });
      await tx.insert(commentLikes).values({ commentId: c, userId: b });
      const rows = await of(tx, autor);
      expect(rows).toHaveLength(1);
      expect(rows[0].type).toBe("comment_like");
      expect(rows[0].targetType).toBe("comment");
      expect(rows[0].targetId).toBe(c);
      expect(rows[0].actorIds).toEqual([a, b]);
      await tx
        .delete(commentLikes)
        .where(and(eq(commentLikes.commentId, c), eq(commentLikes.userId, b)));
      expect((await of(tx, autor))[0].actorIds).toEqual([a]);
      await tx.delete(commentLikes).where(eq(commentLikes.userId, a));
      expect(await of(tx, autor)).toHaveLength(0);
    });
  });

  it("respeita o interruptor de curtidas de quem curtiu e o comentário oculto", async () => {
    await inRollback(async (tx) => {
      const autor = await person(tx);
      const fechado = await person(tx);
      const aberto = await person(tx);
      await shareLikes(tx, fechado, false);
      await shareLikes(tx, aberto, true);
      const c = await comment(tx, autor);
      await tx.insert(commentLikes).values({ commentId: c, userId: fechado });
      expect(await of(tx, autor)).toHaveLength(0);
      await tx
        .update(comments)
        .set({ moderationStatus: "hidden" })
        .where(eq(comments.id, c));
      await tx.insert(commentLikes).values({ commentId: c, userId: aberto });
      expect(await of(tx, autor)).toHaveLength(0);
    });
  });

  it("não notifica com bloqueio", async () => {
    await inRollback(async (tx) => {
      const autor = await person(tx);
      const a = await person(tx);
      await shareLikes(tx, a, true);
      await tx.insert(blocks).values({ blockerId: autor, blockedId: a });
      const c = await comment(tx, autor);
      await tx.insert(commentLikes).values({ commentId: c, userId: a });
      expect(await of(tx, autor)).toHaveLength(0);
    });
  });
});

describe("notificações: moderação", () => {
  async function cenario(tx: Tx) {
    const autor = await person(tx);
    const denunciante = await person(tx);
    const mod = await person(tx, { role: "moderator" });
    const c = await comment(tx, autor);
    const [r] = await tx
      .insert(reports)
      .values({
        reporterId: denunciante,
        targetType: "comment",
        targetId: c,
        targetUserId: autor,
        reason: "spam",
      })
      .returning({ id: reports.id });
    return { autor, denunciante, mod, reportId: r.id };
  }

  const act = (tx: Tx, mod: string, reportId: string, action: string) =>
    asUser(tx, mod, (utx) =>
      utx.execute<{ r: string }>(
        sql`select app.moderation_act(${reportId}::uuid, ${action}, 'Motivo') as r`,
      ),
    );

  it("aviso ao autor e retorno a quem denunciou, sem guardar quem agiu", async () => {
    await inRollback(async (tx) => {
      const { autor, denunciante, mod, reportId } = await cenario(tx);
      expect((await act(tx, mod, reportId, "hide"))[0].r).toBe("ok");
      const [aviso] = await of(tx, autor);
      expect(aviso.type).toBe("moderation_notice");
      expect(aviso.actorId).toBeNull();
      expect(aviso.actorIds).toEqual([]);
      const [retorno] = await of(tx, denunciante);
      expect(retorno.type).toBe("report_outcome");
      expect(retorno.actorId).toBeNull();
      expect(retorno.targetId).toBe(reportId);
      expect(await of(tx, mod)).toHaveLength(0);
    });
  });

  it("dispensar avisa só quem denunciou", async () => {
    await inRollback(async (tx) => {
      const { autor, denunciante, mod, reportId } = await cenario(tx);
      expect((await act(tx, mod, reportId, "dismiss"))[0].r).toBe("ok");
      expect(await of(tx, autor)).toHaveLength(0);
      expect((await of(tx, denunciante)).map((n) => n.type)).toEqual([
        "report_outcome",
      ]);
    });
  });

  it("sanção avisa a pessoa sancionada (advertência direta, sem denúncia)", async () => {
    await inRollback(async (tx) => {
      const alvo = await person(tx);
      const mod = await person(tx, { role: "moderator" });
      const [r] = await asUser(tx, mod, (utx) =>
        utx.execute<{ r: string }>(
          sql`select app.moderation_sanction_apply(${alvo}::uuid, 'warn', null::integer, 'Motivo', null::uuid) as r`,
        ),
      );
      expect(r.r).toBe("ok");
      const [n] = await of(tx, alvo);
      expect(n.type).toBe("moderation_sanction");
      expect(n.actorId).toBeNull();
    });
  });

  it.each([
    ["uphold", "contest_upheld"],
    ["reverse", "contest_reversed"],
  ])(
    "contestação decidida (%s) avisa quem contestou, sem guardar quem decidiu",
    async (decision, targetType) => {
      await inRollback(async (tx) => {
        const { autor, mod, reportId } = await cenario(tx);
        const revisor = await person(tx, { role: "moderator" });
        await act(tx, mod, reportId, "hide");
        const [aviso] = await of(tx, autor);
        const [enviada] = await asUser(tx, autor, (utx) =>
          utx.execute<{ r: string }>(
            sql`select app.moderation_contest_submit(${aviso.targetId}::uuid, 'Engano') as r`,
          ),
        );
        expect(enviada.r).toBe("ok");
        const [{ id }] = await tx.execute<{ id: string }>(
          sql`select id from public.moderation_contests where action_id = ${aviso.targetId}::uuid`,
        );
        const [decidida] = await asUser(tx, revisor, (utx) =>
          utx.execute<{ r: string }>(
            sql`select app.moderation_contest_review(${id}::uuid, ${decision}, 'Motivo') as r`,
          ),
        );
        expect(decidida.r).toBe("ok");
        const retornos = (await of(tx, autor)).filter(
          (n) => n.type === "contest_outcome",
        );
        expect(retornos).toHaveLength(1);
        expect(retornos[0]).toMatchObject({
          actorId: null,
          actorIds: [],
          targetType,
          targetId: aviso.targetId,
        });
        expect(await of(tx, revisor)).toHaveLength(0);
      });
    },
  );
});
