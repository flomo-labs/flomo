import { eq, inArray, sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { submitReport } from "@/domain/report/report";
import type { Tx } from "./client";
import {
  asUser,
  closeTestDb,
  createUser,
  expectNoAccess,
  inRollback,
} from "./integration-test-utils";
import { createReportRepository } from "./report-repository";
import {
  blocks,
  comments,
  follows,
  profiles,
  reportAttempts,
  reports,
  titles,
  userRoles,
} from "./schema";

// Denúncias (migration 0069, #795): gravar só pela função, alvo visível, limite
// por pessoa, RLS de leitura e resposta igual para quem não pode ver o alvo.
afterAll(closeTestDb);

async function person(tx: Tx, isPrivate = false) {
  const id = await createUser(tx, { full_name: "Pessoa de Teste" });
  await tx
    .update(profiles)
    .set({ handle: `t${id.replaceAll("-", "").slice(0, 12)}`, isPrivate })
    .where(eq(profiles.id, id));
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

async function setLimits(tx: Tx, windows: [number, number][]) {
  await tx.execute(sql`delete from public.report_limits`);
  for (const [windowSeconds, maxCount] of windows) {
    await tx.execute(
      sql`insert into public.report_limits (window_seconds, max_count)
          values (${windowSeconds}, ${maxCount})`,
    );
  }
}

const report = (
  tx: Tx,
  me: string,
  targetType: "comment" | "profile",
  targetId: string,
  extra: Record<string, unknown> = {},
) =>
  asUser(tx, me, (t) =>
    submitReport(
      { reports: createReportRepository(t) },
      { id: me },
      {
        targetType,
        targetId,
        reason: "spam",
        ...extra,
      },
    ),
  );

const rowsOf = (tx: Tx, reporterId: string) =>
  tx.select().from(reports).where(eq(reports.reporterId, reporterId));

describe("denúncias no banco", () => {
  it("grava a denúncia de comentário e de perfil, com o dono do alvo", () =>
    inRollback(async (tx) => {
      await setLimits(tx, [[3600, 10]]);
      const [me, author, other] = [
        await person(tx),
        await person(tx),
        await person(tx),
      ];
      const commentId = await commentBy(tx, author);
      expect(
        await report(tx, me, "comment", commentId, { details: " texto " }),
      ).toMatchObject({ ok: true });
      expect(await report(tx, me, "profile", other)).toMatchObject({
        ok: true,
      });
      const rows = await rowsOf(tx, me);
      expect(rows).toHaveLength(2);
      expect(rows.find((r) => r.targetType === "comment")).toMatchObject({
        targetId: commentId,
        targetUserId: author,
        reason: "spam",
        details: "texto",
        status: "open",
      });
      expect(rows.find((r) => r.targetType === "profile")).toMatchObject({
        targetUserId: other,
      });
    }));

  it("repetir a denúncia não cria linha nem gasta limite", () =>
    inRollback(async (tx) => {
      await setLimits(tx, [[3600, 1]]);
      const [me, author] = [await person(tx), await person(tx)];
      const commentId = await commentBy(tx, author);
      await report(tx, me, "comment", commentId);
      expect(await report(tx, me, "comment", commentId)).toMatchObject({
        ok: true,
      });
      expect(await rowsOf(tx, me)).toHaveLength(1);
      expect(
        await tx
          .select()
          .from(reportAttempts)
          .where(eq(reportAttempts.userId, me)),
      ).toHaveLength(1);
    }));

  it("alvo inexistente, próprio ou de quem bloqueou dão a mesma resposta", () =>
    inRollback(async (tx) => {
      await setLimits(tx, [[3600, 10]]);
      const [me, blocker, plain] = [
        await person(tx),
        await person(tx),
        await person(tx),
      ];
      await tx.insert(blocks).values({ blockerId: blocker, blockedId: me });
      const blockerComment = await commentBy(tx, blocker);
      const myComment = await commentBy(tx, me);
      const plainComment = await commentBy(tx, plain);
      const notFound = { error: { code: "TARGET_NOT_FOUND" } };
      expect(
        await report(tx, me, "comment", crypto.randomUUID()),
      ).toMatchObject(notFound);
      expect(await report(tx, me, "comment", blockerComment)).toMatchObject(
        notFound,
      );
      expect(await report(tx, me, "profile", blocker)).toMatchObject(notFound);
      expect(await report(tx, me, "comment", myComment)).toMatchObject(
        notFound,
      );
      expect(
        await report(tx, me, "profile", crypto.randomUUID()),
      ).toMatchObject(notFound);
      expect(await rowsOf(tx, me)).toHaveLength(0);
      // Quem denuncia pode ter bloqueado o alvo.
      await tx.insert(blocks).values({ blockerId: me, blockedId: plain });
      expect(await report(tx, me, "comment", plainComment)).toMatchObject({
        ok: true,
      });
    }));

  it("perfil privado e seus comentários: só o seguidor aceito denuncia", () =>
    inRollback(async (tx) => {
      await setLimits(tx, [[3600, 10]]);
      const [owner, follower, pending, stranger] = [
        await person(tx, true),
        await person(tx),
        await person(tx),
        await person(tx),
      ];
      const commentId = await commentBy(tx, owner);
      await tx.insert(follows).values([
        { followerId: follower, followeeId: owner },
        { followerId: pending, followeeId: owner },
      ]);
      await tx
        .update(follows)
        .set({ status: "accepted" })
        .where(eq(follows.followerId, follower));
      const notFound = { error: { code: "TARGET_NOT_FOUND" } };
      for (const who of [pending, stranger]) {
        expect(await report(tx, who, "comment", commentId)).toMatchObject(
          notFound,
        );
        expect(await report(tx, who, "profile", owner)).toMatchObject(notFound);
      }
      expect(await report(tx, follower, "comment", commentId)).toMatchObject({
        ok: true,
      });
      expect(await report(tx, follower, "profile", owner)).toMatchObject({
        ok: true,
      });
    }));

  it("comentário oculto ou removido pela plataforma não é denunciável", () =>
    inRollback(async (tx) => {
      await setLimits(tx, [[3600, 10]]);
      const [me, author] = [await person(tx), await person(tx)];
      const commentId = await commentBy(tx, author);
      await tx
        .update(comments)
        .set({ moderationStatus: "hidden" })
        .where(eq(comments.id, commentId));
      expect(await report(tx, me, "comment", commentId)).toMatchObject({
        error: { code: "TARGET_NOT_FOUND" },
      });
    }));

  it("limite por pessoa: acima dele recusa, tentativa de alvo inexistente conta, cada pessoa tem o seu", () =>
    inRollback(async (tx) => {
      await setLimits(tx, [[3600, 2]]);
      const [me, author, other] = [
        await person(tx),
        await person(tx),
        await person(tx),
      ];
      const commentId = await commentBy(tx, author);
      await report(tx, me, "comment", crypto.randomUUID());
      await report(tx, me, "profile", author);
      expect(await report(tx, me, "comment", commentId)).toMatchObject({
        error: { code: "RATE_LIMITED" },
      });
      expect(await rowsOf(tx, me)).toHaveLength(1);
      expect(await report(tx, other, "comment", commentId)).toMatchObject({
        ok: true,
      });
    }));

  it("sem limite configurado recusa (falha fechada)", () =>
    inRollback(async (tx) => {
      await setLimits(tx, []);
      const [me, author] = [await person(tx), await person(tx)];
      expect(await report(tx, me, "profile", author)).toMatchObject({
        error: { code: "REPORT_LIMITS_NOT_CONFIGURED" },
      });
    }));

  it("entrada inválida chega recusada pelo caso de uso e pela função", () =>
    inRollback(async (tx) => {
      await setLimits(tx, [[3600, 10]]);
      const [me, author] = [await person(tx), await person(tx)];
      expect(
        await report(tx, me, "profile", author, { reason: "chato" }),
      ).toMatchObject({ error: { code: "INVALID_INPUT" } });
      await expect(
        asUser(tx, me, (t) =>
          t.transaction((sp) =>
            sp.execute(
              sql`select app.report_submit('profile', ${author}::uuid, 'chato', null)`,
            ),
          ),
        ),
      ).rejects.toMatchObject({ cause: { code: "22023" } });
    }));

  it("anônimo não chama a função", () =>
    inRollback(async (tx) => {
      await expect(
        tx.transaction(async (sp) => {
          await sp.execute(sql`set local role anon`);
          await sp.execute(
            sql`select app.report_submit('profile', ${crypto.randomUUID()}::uuid, 'spam', null)`,
          );
        }),
      ).rejects.toMatchObject({ cause: { code: "42501" } });
    }));

  it("RLS: cada pessoa lê só as próprias; admin lê todas; ninguém grava direto", () =>
    inRollback(async (tx) => {
      await setLimits(tx, [[3600, 10]]);
      const [a, b, admin, target] = [
        await person(tx),
        await person(tx),
        await person(tx),
        await person(tx),
      ];
      await tx.insert(userRoles).values({ userId: admin, role: "admin" });
      await report(tx, a, "profile", target);
      await report(tx, b, "profile", target);
      const own = (me: string) =>
        asUser(tx, me, (t) =>
          t
            .select()
            .from(reports)
            .where(inArray(reports.targetUserId, [target])),
        );
      expect(await own(a)).toHaveLength(1);
      expect(await own(target)).toHaveLength(0);
      expect(await own(admin)).toHaveLength(2);

      await expectNoAccess(() =>
        asUser(tx, a, (t) =>
          t.transaction((sp) =>
            sp
              .insert(reports)
              .values({
                reporterId: a,
                targetType: "profile",
                targetId: admin,
                targetUserId: admin,
                reason: "spam",
              })
              .returning(),
          ),
        ),
      );
      await expectNoAccess(() =>
        asUser(tx, a, (t) =>
          t.transaction((sp) =>
            sp
              .update(reports)
              .set({ status: "dismissed" })
              .where(eq(reports.reporterId, a))
              .returning(),
          ),
        ),
      );
      await expectNoAccess(() =>
        asUser(tx, a, (t) =>
          t.transaction((sp) => sp.select().from(sql`public.report_limits`)),
        ),
      );
    }));
});
