import { eq, sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { createComment } from "@/domain/comment/comments";
import { type Tx } from "./client";
import { createCommentRepository } from "./comment-repository";
import { createLibraryRepository } from "./library-repository";
import {
  asUser,
  closeTestDb,
  createUser,
  expectNoAccess,
  inRollback,
} from "./integration-test-utils";
import { commentAttempts, comments, titles } from "./schema";

// Limite de publicações de comentários (migration 0093, #820): o gatilho
// `comments_rate_limit` conta cada comentário criado, inclusive no ciclo
// comentar e apagar, e recusa o que passa do limite.
afterAll(closeTestDb);

async function setCommentLimits(
  tx: Tx,
  windows: [windowSeconds: number, maxCount: number][],
) {
  await tx.execute(sql`delete from public.comment_limits`);
  for (const [windowSeconds, maxCount] of windows) {
    await tx.execute(
      sql`insert into public.comment_limits (window_seconds, max_count)
          values (${windowSeconds}, ${maxCount})`,
    );
  }
}

async function createTitle(tx: Tx) {
  const [title] = await tx
    .insert(titles)
    .values({ mediaType: "movie", originalTitle: "Filme" })
    .returning({ id: titles.id });
  return title.id;
}

const publish = (tx: Tx, userId: string, titleId: string) =>
  asUser(tx, userId, (t) =>
    t
      .insert(comments)
      .values({ userId, titleId, body: "Comentário" })
      .returning({ id: comments.id }),
  );

const remove = (tx: Tx, userId: string, commentId: string) =>
  asUser(tx, userId, (t) =>
    t.delete(comments).where(eq(comments.id, commentId)),
  );

const refused = { cause: { code: "CL001" } };

const attemptsOf = (tx: Tx, userId: string) =>
  tx.select().from(commentAttempts).where(eq(commentAttempts.userId, userId));

describe("limite de publicações de comentários no banco", () => {
  it("abaixo do limite publica; acima, recusa e nada é criado", () =>
    inRollback(async (tx) => {
      await setCommentLimits(tx, [[3600, 2]]);
      const me = await createUser(tx);
      const title = await createTitle(tx);
      await publish(tx, me, title);
      await publish(tx, me, title);
      await expect(publish(tx, me, title)).rejects.toMatchObject(refused);
      expect(
        await tx.select().from(comments).where(eq(comments.userId, me)),
      ).toHaveLength(2);
    }));

  it("comentar e apagar em ciclo também conta, e editar não", () =>
    inRollback(async (tx) => {
      await setCommentLimits(tx, [[3600, 2]]);
      const me = await createUser(tx);
      const title = await createTitle(tx);
      const [first] = await publish(tx, me, title);
      await remove(tx, me, first.id);
      const [second] = await publish(tx, me, title);
      await asUser(tx, me, (t) =>
        t
          .update(comments)
          .set({ body: "Editado" })
          .where(eq(comments.id, second.id)),
      );
      await remove(tx, me, second.id);
      await expect(publish(tx, me, title)).rejects.toMatchObject(refused);
    }));

  it("o caso de uso devolve RATE_LIMITED e a transação segue utilizável", () =>
    inRollback(async (tx) => {
      await setCommentLimits(tx, [[3600, 1]]);
      const me = await createUser(tx);
      const titleId = await createTitle(tx);
      await publish(tx, me, titleId);
      await asUser(tx, me, async (t) => {
        const deps = {
          comments: createCommentRepository(t),
          library: createLibraryRepository(t),
        };
        expect(
          await createComment(deps, { id: me }, { titleId, body: "Outro" }),
        ).toMatchObject({ error: { code: "RATE_LIMITED" } });
        expect(await deps.comments.listMine(me, titleId)).toHaveLength(1);
      });
    }));

  it("cada pessoa tem o próprio limite", () =>
    inRollback(async (tx) => {
      await setCommentLimits(tx, [[3600, 1]]);
      const me = await createUser(tx);
      const other = await createUser(tx);
      const title = await createTitle(tx);
      await publish(tx, me, title);
      await expect(publish(tx, other, title)).resolves.toHaveLength(1);
    }));

  it("comentário fora da janela deixa de contar", () =>
    inRollback(async (tx) => {
      await setCommentLimits(tx, [[60, 1]]);
      const me = await createUser(tx);
      const title = await createTitle(tx);
      await publish(tx, me, title);
      await tx
        .update(commentAttempts)
        .set({ createdAt: sql`now() - interval '2 minutes'` })
        .where(eq(commentAttempts.userId, me));
      await expect(publish(tx, me, title)).resolves.toHaveLength(1);
      expect(await attemptsOf(tx, me)).toHaveLength(1);
    }));

  it("sem limite configurado, publica e não registra tentativa", () =>
    inRollback(async (tx) => {
      await setCommentLimits(tx, []);
      const me = await createUser(tx);
      const title = await createTitle(tx);
      await expect(publish(tx, me, title)).resolves.toHaveLength(1);
      expect(await attemptsOf(tx, me)).toHaveLength(0);
    }));

  it("o cliente não lê os limites nem as tentativas", () =>
    inRollback(async (tx) => {
      const me = await createUser(tx);
      await expectNoAccess(() =>
        asUser(tx, me, (t) =>
          t.transaction((sp) =>
            sp.execute(sql`select * from public.comment_limits`),
          ),
        ),
      );
      await expectNoAccess(() =>
        asUser(tx, me, (t) =>
          t.transaction((sp) => sp.select().from(commentAttempts)),
        ),
      );
    }));
});
