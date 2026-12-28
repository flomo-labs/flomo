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
  comments,
  follows,
  moderatorPermissions,
  profiles,
  ratingComparisons,
  titles,
  userRoles,
  userTitles,
} from "./schema";

// Conta banida não age (migration 0091, #815). Filtra pelos ids criados: o
// flomo-dev tem dados reais.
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

async function title(tx: Tx) {
  const [row] = await tx
    .insert(titles)
    .values({ mediaType: "movie", originalTitle: "Filme de Teste" })
    .returning({ id: titles.id });
  return row.id;
}

// Savepoint: o erro esperado não pode abortar a transação do teste.
function as<T>(tx: Tx, userId: string, fn: (utx: Tx) => Promise<T>) {
  return tx.transaction((sp) => asUser(sp, userId, fn));
}

async function sanction(tx: Tx, user: string, kind: "ban" | "suspend") {
  const admin = await person(tx, "admin");
  const days = kind === "suspend" ? 7 : null;
  await as(tx, admin, (utx) =>
    utx.execute(
      sql`select app.moderation_sanction_apply(${user}, ${kind}, ${days}::integer, 'motivo')`,
    ),
  );
}

const restricted = { cause: { code: "SN001" } };

describe("conta banida", () => {
  it("não cria nem altera conteúdo, mas apaga o que é seu", async () => {
    await inRollback(async (tx) => {
      const user = await person(tx);
      const titleId = await title(tx);
      const other = await title(tx);
      const mine = () =>
        as(tx, user, (utx) =>
          utx.insert(userTitles).values({
            userId: user,
            titleId,
            status: "watchlist",
          }),
        );
      await mine();
      await sanction(tx, user, "ban");

      await expect(
        as(tx, user, (utx) =>
          utx
            .insert(userTitles)
            .values({ userId: user, titleId: other, status: "watchlist" }),
        ),
      ).rejects.toMatchObject(restricted);
      await expect(
        as(tx, user, (utx) =>
          utx
            .update(userTitles)
            .set({ status: "paused" })
            .where(eq(userTitles.userId, user)),
        ),
      ).rejects.toMatchObject(restricted);
      await expect(
        as(tx, user, (utx) =>
          utx
            .update(profiles)
            .set({ handle: `n${user.replaceAll("-", "").slice(0, 12)}` })
            .where(eq(profiles.id, user)),
        ),
      ).rejects.toMatchObject(restricted);

      const deleted = await as(tx, user, (utx) =>
        utx.delete(userTitles).where(eq(userTitles.userId, user)).returning(),
      );
      expect(deleted).toHaveLength(1);
    });
  });

  it("não grava comparação de nota, mas apaga as que tem", async () => {
    await inRollback(async (tx) => {
      const user = await person(tx);
      const answer = {
        userId: user,
        sessionId: crypto.randomUUID(),
        titleId: await title(tx),
        otherTitleId: await title(tx),
        otherHalfStars: 7,
        answer: "same",
      };
      const record = () =>
        as(tx, user, (utx) =>
          utx.insert(ratingComparisons).values(answer),
        );
      await record();
      await sanction(tx, user, "ban");

      await as(tx, user, (utx) => utx.delete(ratingComparisons));
      await expect(record()).rejects.toMatchObject(restricted);
    });
  });

  it("ainda troca a privacidade, mesmo com pedido de seguir pendente", async () => {
    await inRollback(async (tx) => {
      const user = await person(tx);
      const follower = await person(tx);
      await tx
        .update(profiles)
        .set({ isPrivate: true })
        .where(eq(profiles.id, user));
      await as(tx, follower, (utx) =>
        utx.insert(follows).values({ followerId: follower, followeeId: user }),
      );
      await sanction(tx, user, "ban");

      await expect(
        as(tx, user, (utx) =>
          utx
            .update(follows)
            .set({ status: "accepted" })
            .where(eq(follows.followeeId, user)),
        ),
      ).rejects.toMatchObject(restricted);
      await as(tx, user, (utx) =>
        utx
          .update(profiles)
          .set({ isPrivate: false })
          .where(eq(profiles.id, user)),
      );
    });
  });

  it("ainda apaga o histórico inteiro", async () => {
    await inRollback(async (tx) => {
      const user = await person(tx);
      const titleId = await title(tx);
      await as(tx, user, (utx) =>
        utx
          .insert(userTitles)
          .values({ userId: user, titleId, status: "watchlist" }),
      );
      await sanction(tx, user, "ban");
      await as(tx, user, (utx) =>
        utx.execute(sql`select app.clear_my_history()`),
      );
      const left = await tx
        .select()
        .from(userTitles)
        .where(eq(userTitles.userId, user));
      expect(left).toHaveLength(0);
    });
  });

  it("perde os papéis de administração e moderação", async () => {
    await inRollback(async (tx) => {
      const admin = await person(tx, "admin");
      const roles = () =>
        as(tx, admin, (utx) =>
          utx.execute<{ admin: boolean; moderator: boolean }>(
            sql`select app.is_admin() as admin, app.is_moderator() as moderator`,
          ),
        );
      expect((await roles())[0]).toEqual({ admin: true, moderator: true });
      await sanction(tx, admin, "ban");
      expect((await roles())[0]).toEqual({ admin: false, moderator: false });
    });
  });

  it("não modera, mesmo mantendo o papel", async () => {
    await inRollback(async (tx) => {
      const moderator = await person(tx, "moderator");
      const allowed = () =>
        as(tx, moderator, (utx) =>
          utx.execute<{ ok: boolean }>(
            sql`select app.has_permission('reports') as ok`,
          ),
        );
      expect((await allowed())[0].ok).toBe(true);
      await sanction(tx, moderator, "ban");
      expect((await allowed())[0].ok).toBe(false);
    });
  });

  it("não impede a moderação de agir sobre o conteúdo dela", async () => {
    await inRollback(async (tx) => {
      const user = await person(tx);
      const [comment] = await tx
        .insert(comments)
        .values({ userId: user, titleId: await title(tx), body: "texto" })
        .returning({ id: comments.id });
      await sanction(tx, user, "ban");
      const moderator = await person(tx, "moderator");
      // Sem claims de banido, a escrita passa pelo gatilho.
      await tx.execute(
        sql`select set_config('request.jwt.claims', ${JSON.stringify({ sub: moderator })}, true)`,
      );
      const updated = await tx
        .update(comments)
        .set({ containsSpoilers: true })
        .where(eq(comments.id, comment.id))
        .returning();
      expect(updated).toHaveLength(1);
    });
  });

  it("suspensão continua liberando a própria biblioteca", async () => {
    await inRollback(async (tx) => {
      const user = await person(tx);
      const titleId = await title(tx);
      await sanction(tx, user, "suspend");
      await as(tx, user, (utx) =>
        utx
          .insert(userTitles)
          .values({ userId: user, titleId, status: "watchlist" }),
      );
    });
  });
});
