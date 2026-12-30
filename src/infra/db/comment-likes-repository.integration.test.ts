import { eq } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import type { Tx } from "./client";
import { createCommentRepository } from "./comment-repository";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";
import { blocks, comments, mutes, profiles, titles } from "./schema";

// Repositório de comentários com curtidas (#396), sobre a migration 0036: o
// SQL da regra já é coberto em comment-likes.integration.test.ts.
afterAll(closeTestDb);

async function person(tx: Tx) {
  const id = await createUser(tx, { full_name: "Pessoa de Teste" });
  await tx
    .update(profiles)
    .set({ handle: `t${id.replaceAll("-", "").slice(0, 12)}` })
    .where(eq(profiles.id, id));
  return id;
}

async function scene(tx: Tx) {
  const author = await person(tx);
  const [title] = await tx
    .insert(titles)
    .values({ mediaType: "movie", originalTitle: "Filme" })
    .returning({ id: titles.id });
  const [row] = await tx
    .insert(comments)
    .values({ userId: author, titleId: title.id, body: "oi" })
    .returning({ id: comments.id });
  return { author, titleId: title.id, commentId: row.id };
}

describe("repositório de comentários: curtidas", () => {
  it("like e unlike devolvem a contagem; comentário inexistente vira 'não pode'", () =>
    inRollback(async (tx) => {
      const { commentId } = await scene(tx);
      const viewer = await person(tx);
      const liked = await asUser(tx, viewer, (t) =>
        createCommentRepository(t).like(viewer, commentId),
      );
      expect(liked).toEqual({ likeCount: 1, likedByMe: true });
      const missing = await asUser(tx, viewer, (t) =>
        createCommentRepository(t).like(
          viewer,
          "00000000-0000-4000-8000-000000000000",
        ),
      );
      expect(missing).toBeUndefined();
      const unliked = await asUser(tx, viewer, (t) =>
        createCommentRepository(t).unlike(viewer, commentId),
      );
      expect(unliked).toEqual({ likeCount: 0, likedByMe: false });
      const unlikedMissing = await asUser(tx, viewer, (t) =>
        createCommentRepository(t).unlike(
          viewer,
          "00000000-0000-4000-8000-000000000000",
        ),
      );
      expect(unlikedMissing).toBeUndefined();
    }));

  it("listOthers e listMine trazem likeCount e likedByMe", () =>
    inRollback(async (tx) => {
      const { author, titleId, commentId } = await scene(tx);
      const viewer = await person(tx);
      await asUser(tx, viewer, (t) =>
        createCommentRepository(t).like(viewer, commentId),
      );
      await asUser(tx, author, (t) =>
        createCommentRepository(t).like(author, commentId),
      );
      const others = await asUser(tx, viewer, (t) =>
        createCommentRepository(t).listOthers(viewer, titleId, null, 10, null),
      );
      expect(others).toMatchObject([
        { id: commentId, likeCount: 2, likedByMe: true },
      ]);
      const mine = await asUser(tx, author, (t) =>
        createCommentRepository(t).listMine(author, titleId),
      );
      expect(mine).toMatchObject([
        { id: commentId, likeCount: 2, likedByMe: true },
      ]);
    }));
});

describe("repositório de comentários: contagem por alvo", () => {
  it("conta os publicados e deixa de fora oculto, bloqueado e silenciado", () =>
    inRollback(async (tx) => {
      const { author, titleId } = await scene(tx);
      const viewer = await person(tx);
      const blocked = await person(tx);
      const muted = await person(tx);
      await tx.insert(comments).values([
        { userId: viewer, titleId, body: "meu" },
        { userId: author, titleId, body: "x", moderationStatus: "hidden" },
        { userId: blocked, titleId, body: "bloqueado" },
        { userId: muted, titleId, body: "silenciado" },
      ]);
      await tx.insert(blocks).values({ blockerId: viewer, blockedId: blocked });
      await tx.insert(mutes).values({ muterId: viewer, mutedId: muted });
      const counts = await asUser(tx, viewer, (t) =>
        createCommentRepository(t).countByTarget(viewer, titleId),
      );
      expect(counts).toEqual([{ seasonId: null, episodeId: null, count: 2 }]);
    }));

  it("findVisible traz o publicado e nada do oculto, bloqueado ou silenciado", () =>
    inRollback(async (tx) => {
      const { author, titleId } = await scene(tx);
      const viewer = await person(tx);
      const blocked = await person(tx);
      const muted = await person(tx);
      const rows = await tx
        .insert(comments)
        .values([
          { userId: viewer, titleId, body: "meu" },
          { userId: author, titleId, body: "x", moderationStatus: "hidden" },
          { userId: blocked, titleId, body: "bloqueado" },
          { userId: muted, titleId, body: "silenciado" },
        ])
        .returning({ id: comments.id });
      await tx.insert(blocks).values({ blockerId: viewer, blockedId: blocked });
      await tx.insert(mutes).values({ muterId: viewer, mutedId: muted });
      const found = await asUser(tx, viewer, async (t) => {
        const repo = createCommentRepository(t);
        const bodies = [];
        for (const { id } of rows) {
          bodies.push((await repo.findVisible(viewer, id))?.body ?? null);
        }
        return bodies;
      });
      expect(found).toEqual(["meu", null, null, null]);
    }));
});
