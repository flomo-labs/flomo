import { eq, sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import type { Tx } from "./client";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";
import {
  accountSanctions,
  comments,
  moderatorPermissions,
  profiles,
  reports,
  titles,
  userRoles,
} from "./schema";

// Sanções (migration 0073, #801): quem aplica, o que a suspensão e o banimento
// travam, aviso, contestação e desfazer. Filtra pelos ids criados: o flomo-dev
// tem dados reais.
afterAll(closeTestDb);

async function person(
  tx: Tx,
  role?: "admin" | "moderator",
  permissions: string[] = ["reports", "sanctions"],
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

async function call<
  T extends Record<string, unknown> = Record<string, unknown>,
>(tx: Tx, userId: string, query: ReturnType<typeof sql>) {
  // Savepoint: o erro esperado não pode abortar a transação do teste.
  return tx.transaction((sp) =>
    asUser(sp, userId, async (utx) => utx.execute<T>(query)),
  );
}

const apply = (
  tx: Tx,
  actor: string,
  user: string,
  kind: string,
  days: number | null = null,
  reportId: string | null = null,
) =>
  call<{ r: string }>(
    tx,
    actor,
    sql`select app.moderation_sanction_apply(${user}::uuid, ${kind}, ${days}::integer, 'Motivo da sanção', ${reportId}::uuid) as r`,
  ).then((rows) => rows[0].r);

const restriction = async (tx: Tx, user: string) =>
  (
    await call<{ kind: string }>(
      tx,
      user,
      sql`select kind from app.my_restriction()`,
    )
  )[0]?.kind ?? null;

async function title(tx: Tx) {
  const [t] = await tx
    .insert(titles)
    .values({ mediaType: "tv", originalTitle: "Série" })
    .returning({ id: titles.id });
  return t.id;
}

describe("aplicar sanção", () => {
  it("advertência não restringe, mas fica no aviso e no registro", () =>
    inRollback(async (tx) => {
      const mod = await person(tx, "moderator");
      const alvo = await person(tx);
      expect(await apply(tx, mod, alvo, "warn")).toBe("ok");
      expect(await restriction(tx, alvo)).toBeNull();
      const avisos = await call<Record<string, unknown>>(
        tx,
        alvo,
        sql`select * from app.my_sanction_notices()`,
      );
      expect(avisos).toHaveLength(1);
      expect(avisos[0]).toMatchObject({
        kind: "warn",
        reason: "Motivo da sanção",
        contest_id: null,
      });
      expect(Object.keys(avisos[0])).not.toContain("actor_id");
      const resumo = await call<{ total: number; unseen: number }>(
        tx,
        alvo,
        sql`select * from app.moderation_notice_summary()`,
      );
      expect(resumo[0]).toMatchObject({ total: 1, unseen: 1 });
    }));

  it("suspensão tem prazo fixo e termina sozinha", () =>
    inRollback(async (tx) => {
      const mod = await person(tx, "moderator");
      const alvo = await person(tx);
      expect(await apply(tx, mod, alvo, "suspend", 7)).toBe("ok");
      expect(await restriction(tx, alvo)).toBe("suspended");
      await tx
        .update(accountSanctions)
        .set({ endsAt: sql`now() - interval '1 second'` })
        .where(eq(accountSanctions.userId, alvo));
      expect(await restriction(tx, alvo)).toBeNull();
    }));

  it("recusa prazo fora de 1, 7 e 30 e prazo em advertência", () =>
    inRollback(async (tx) => {
      const mod = await person(tx, "moderator");
      const alvo = await person(tx);
      await expect(apply(tx, mod, alvo, "suspend", 3)).rejects.toMatchObject({
        cause: { code: "22023" },
      });
      await expect(apply(tx, mod, alvo, "suspend")).rejects.toMatchObject({
        cause: { code: "22023" },
      });
      await expect(apply(tx, mod, alvo, "warn", 7)).rejects.toMatchObject({
        cause: { code: "22023" },
      });
    }));

  it("só quem tem `sanctions` aplica; só admin bane", () =>
    inRollback(async (tx) => {
      const soReports = await person(tx, "moderator", ["reports"]);
      const mod = await person(tx, "moderator");
      const admin = await person(tx, "admin");
      const alvo = await person(tx);
      await expect(apply(tx, soReports, alvo, "warn")).rejects.toMatchObject({
        cause: { code: "42501" },
      });
      await expect(apply(tx, alvo, mod, "warn")).rejects.toMatchObject({
        cause: { code: "42501" },
      });
      expect(await apply(tx, mod, alvo, "ban")).toBe("ban_requires_admin");
      expect(await apply(tx, admin, alvo, "ban")).toBe("ok");
      expect(await restriction(tx, alvo)).toBe("banned");
      expect(await apply(tx, admin, alvo, "ban")).toBe("already_banned");
    }));

  it("ninguém sanciona a si mesmo nem admin, se não for admin", () =>
    inRollback(async (tx) => {
      const mod = await person(tx, "moderator");
      const admin = await person(tx, "admin");
      expect(await apply(tx, mod, mod, "warn")).toBe("self");
      expect(await apply(tx, mod, admin, "warn")).toBe("protected");
      expect(await apply(tx, admin, admin, "warn")).toBe("self");
    }));

  it("resolve a denúncia de origem e recusa denúncia de outra pessoa", () =>
    inRollback(async (tx) => {
      const mod = await person(tx, "moderator");
      const alvo = await person(tx);
      const outro = await person(tx);
      const denunciante = await person(tx);
      const insert = async (target: string) =>
        (
          await tx
            .insert(reports)
            .values({
              reporterId: denunciante,
              targetType: "profile",
              targetId: target,
              targetUserId: target,
              reason: "spam",
            })
            .returning({ id: reports.id })
        )[0].id;
      const r = await insert(alvo);
      const rOutro = await insert(outro);
      expect(await apply(tx, mod, alvo, "warn", null, rOutro)).toBe(
        "report_mismatch",
      );
      expect(await apply(tx, mod, alvo, "warn", null, r)).toBe("ok");
      const [row] = await tx
        .select({ status: reports.status })
        .from(reports)
        .where(eq(reports.id, r));
      expect(row.status).toBe("resolved");
      expect(await apply(tx, mod, alvo, "warn", null, r)).toBe(
        "already_handled",
      );
    }));

  it("mostra o histórico a quem aplica, não a quem só tem `reports`", () =>
    inRollback(async (tx) => {
      const mod = await person(tx, "moderator");
      const soReports = await person(tx, "moderator", ["reports"]);
      const alvo = await person(tx);
      await apply(tx, mod, alvo, "warn");
      await apply(tx, mod, alvo, "suspend", 1);
      const historico = await call<{ kind: string; counts_as_repeat: boolean }>(
        tx,
        mod,
        sql`select * from app.moderation_sanction_history(${alvo}::uuid)`,
      );
      expect(historico.map((h) => h.kind).sort()).toEqual(["suspend", "warn"]);
      expect(historico.every((h) => h.counts_as_repeat)).toBe(true);
      await expect(
        call(
          tx,
          soReports,
          sql`select * from app.moderation_sanction_history(${alvo}::uuid)`,
        ),
      ).rejects.toMatchObject({ cause: { code: "42501" } });
    }));
});

describe("o que a restrição trava", () => {
  it("suspenso não comenta, não edita comentário, não segue, não denuncia nem edita o perfil; ler e apagar continuam", () =>
    inRollback(async (tx) => {
      const mod = await person(tx, "moderator");
      const alvo = await person(tx);
      const outro = await person(tx);
      const t = await title(tx);
      const [c] = await tx
        .insert(comments)
        .values({ userId: alvo, titleId: t, body: "antes" })
        .returning({ id: comments.id });
      await apply(tx, mod, alvo, "suspend", 1);
      // Sem limite configurado a função recusa antes (RP002); só repõe se vazio.
      await tx.execute(
        sql`insert into public.report_limits (window_seconds, max_count)
            select 3600, 1000 where not exists (select 1 from public.report_limits)`,
      );

      const sn001 = { cause: { code: "SN001" } };
      await expect(
        call(
          tx,
          alvo,
          sql`insert into public.comments (user_id, title_id, body) values (${alvo}::uuid, ${t}::uuid, 'depois')`,
        ),
      ).rejects.toMatchObject(sn001);
      await expect(
        call(
          tx,
          alvo,
          sql`update public.comments set body = 'editado' where id = ${c.id}::uuid`,
        ),
      ).rejects.toMatchObject(sn001);
      await expect(
        call(
          tx,
          alvo,
          sql`insert into public.follows (follower_id, followee_id) values (${alvo}::uuid, ${outro}::uuid)`,
        ),
      ).rejects.toMatchObject(sn001);
      await expect(
        call(
          tx,
          alvo,
          sql`update public.profiles set bio = 'nova' where id = ${alvo}::uuid`,
        ),
      ).rejects.toMatchObject(sn001);
      await expect(
        call(
          tx,
          alvo,
          sql`select app.report_submit('profile', ${outro}::uuid, 'spam', null)`,
        ),
      ).rejects.toMatchObject(sn001);

      // Lê e apaga o que é dela; o resto da conta segue.
      const lidos = await call(
        tx,
        alvo,
        sql`select id from public.comments where id = ${c.id}::uuid`,
      );
      expect(lidos).toHaveLength(1);
      await call(
        tx,
        alvo,
        sql`delete from public.comments where id = ${c.id}::uuid`,
      );
    }));

  it("sem sanção, ou com a sanção desfeita, tudo volta", () =>
    inRollback(async (tx) => {
      const mod = await person(tx, "moderator");
      const alvo = await person(tx);
      const t = await title(tx);
      await apply(tx, mod, alvo, "suspend", 30);
      const [s] = await tx
        .select({ id: accountSanctions.id })
        .from(accountSanctions)
        .where(eq(accountSanctions.userId, alvo));
      const outroMod = await person(tx, "moderator");
      const [lift] = await call<{ r: string }>(
        tx,
        outroMod,
        sql`select app.moderation_sanction_lift(${s.id}::uuid, 'Engano') as r`,
      );
      expect(lift.r).toBe("ok");
      expect(await restriction(tx, alvo)).toBeNull();
      await call(
        tx,
        alvo,
        sql`insert into public.comments (user_id, title_id, body) values (${alvo}::uuid, ${t}::uuid, 'volta')`,
      );
    }));

  it("só admin desfaz banimento", () =>
    inRollback(async (tx) => {
      const mod = await person(tx, "moderator");
      const admin = await person(tx, "admin");
      const alvo = await person(tx);
      await apply(tx, admin, alvo, "ban");
      const [s] = await tx
        .select({ id: accountSanctions.id })
        .from(accountSanctions)
        .where(eq(accountSanctions.userId, alvo));
      const lift = (user: string) =>
        call<{ r: string }>(
          tx,
          user,
          sql`select app.moderation_sanction_lift(${s.id}::uuid, 'Revisto') as r`,
        ).then((rows) => rows[0].r);
      expect(await lift(mod)).toBe("ban_requires_admin");
      expect(await lift(admin)).toBe("ok");
      expect(await lift(admin)).toBe("already_lifted");
      expect(await restriction(tx, alvo)).toBeNull();
    }));
});

describe("contestação de sanção", () => {
  it("a pessoa contesta uma vez; quem decide é outra com `sanctions`", () =>
    inRollback(async (tx) => {
      const mod = await person(tx, "moderator");
      const outroMod = await person(tx, "moderator");
      const soReports = await person(tx, "moderator", ["reports"]);
      const alvo = await person(tx);
      await apply(tx, mod, alvo, "suspend", 7);
      const [aviso] = await call<{ action_id: string }>(
        tx,
        alvo,
        sql`select action_id from app.my_sanction_notices()`,
      );
      const [a] = await call<{ r: string }>(
        tx,
        alvo,
        sql`select app.moderation_contest_submit(${aviso.action_id}::uuid, 'Foi engano') as r`,
      );
      expect(a.r).toBe("ok");
      const [b] = await call<{ r: string }>(
        tx,
        alvo,
        sql`select app.moderation_contest_submit(${aviso.action_id}::uuid, 'De novo') as r`,
      );
      expect(b.r).toBe("already_contested");

      // Fila própria, só para `sanctions`; a de comentários não a mostra.
      const fila = await call<{ contest_id: string }>(
        tx,
        outroMod,
        sql`select * from app.moderation_open_sanction_contests(10)`,
      );
      const mine = fila.filter((f) => f.contest_id);
      expect(mine.length).toBeGreaterThan(0);
      await expect(
        call(
          tx,
          soReports,
          sql`select * from app.moderation_open_sanction_contests(10)`,
        ),
      ).rejects.toMatchObject({ cause: { code: "42501" } });
      const filaComentarios = await call<{ action_id: string }>(
        tx,
        soReports,
        sql`select * from app.moderation_open_contests(100)`,
      );
      expect(
        filaComentarios.find((f) => f.action_id === aviso.action_id),
      ).toBeUndefined();

      const [contest] = fila.filter(
        (f) =>
          (f as unknown as { action_id: string }).action_id === aviso.action_id,
      );
      const id = contest.contest_id;
      const review = (user: string, decision: string) =>
        call<{ r: string }>(
          tx,
          user,
          sql`select app.moderation_contest_review(${id}::uuid, ${decision}, 'Decisão') as r`,
        ).then((rows) => rows[0].r);
      await expect(review(soReports, "reverse")).rejects.toMatchObject({
        cause: { code: "42501" },
      });
      expect(await review(mod, "reverse")).toBe("same_actor");
      expect(await review(outroMod, "reverse")).toBe("ok");
      expect(await restriction(tx, alvo)).toBeNull();
      expect(await review(outroMod, "uphold")).toBe("already_reviewed");
    }));

  it("contestação de banimento só é decidida por admin; manter não desfaz", () =>
    inRollback(async (tx) => {
      const admin = await person(tx, "admin");
      const outroAdmin = await person(tx, "admin");
      const mod = await person(tx, "moderator");
      const alvo = await person(tx);
      await apply(tx, admin, alvo, "ban");
      const [aviso] = await call<{ action_id: string }>(
        tx,
        alvo,
        sql`select action_id from app.my_sanction_notices()`,
      );
      await call(
        tx,
        alvo,
        sql`select app.moderation_contest_submit(${aviso.action_id}::uuid, 'Revejam')`,
      );
      const [contest] = await tx.execute<{ id: string }>(
        sql`select id from public.moderation_contests where action_id = ${aviso.action_id}::uuid`,
      );
      const review = (user: string, decision: string) =>
        call<{ r: string }>(
          tx,
          user,
          sql`select app.moderation_contest_review(${contest.id}::uuid, ${decision}, 'Decisão') as r`,
        ).then((rows) => rows[0].r);
      expect(await review(mod, "reverse")).toBe("ban_requires_admin");
      expect(await review(outroAdmin, "uphold")).toBe("ok");
      expect(await restriction(tx, alvo)).toBe("banned");
    }));
});
