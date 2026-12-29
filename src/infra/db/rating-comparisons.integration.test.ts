import { sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import type { Tx } from "./client";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";
import { ratingComparisons, titles } from "./schema";

// Exercita a migration 0106 (#1104): tabela `rating_comparisons` (RLS, grants
// e CHECKs).
afterAll(closeTestDb);

const INSUFFICIENT_PRIVILEGE = "42501";
const CHECK_VIOLATION = "23514";
const UNIQUE_VIOLATION = "23505";

function pgError(code: string) {
  return expect.objectContaining({
    cause: expect.objectContaining({ code }),
  });
}

async function createMovie(tx: Tx) {
  const [row] = await tx
    .insert(titles)
    .values({ mediaType: "movie", originalTitle: "Filme de teste" })
    .returning({ id: titles.id });
  return row.id;
}

async function answer(tx: Tx, userId: string) {
  return {
    userId,
    sessionId: crypto.randomUUID(),
    titleId: await createMovie(tx),
    otherTitleId: await createMovie(tx),
    otherHalfStars: 7,
    answer: "subject",
  };
}

describe("rating_comparisons", () => {
  it("só o próprio usuário lê e apaga as respostas", () =>
    inRollback(async (tx) => {
      const me = await createUser(tx);
      const other = await createUser(tx);
      const row = await answer(tx, me);
      await asUser(tx, me, (u) => u.insert(ratingComparisons).values(row));

      await asUser(tx, other, async (u) => {
        expect(await u.select().from(ratingComparisons)).toHaveLength(0);
        await u.delete(ratingComparisons);
      });
      await asUser(tx, me, async (u) => {
        expect(await u.select().from(ratingComparisons)).toHaveLength(1);
      });
    }));

  it("recusa gravar em nome de outra pessoa e alterar uma resposta", () =>
    inRollback(async (tx) => {
      const me = await createUser(tx);
      const other = await createUser(tx);
      const row = await answer(tx, me);
      await expect(
        asUser(tx, other, (u) => u.insert(ratingComparisons).values(row)),
      ).rejects.toEqual(pgError(INSUFFICIENT_PRIVILEGE));
      await expect(
        asUser(tx, me, (u) =>
          u.update(ratingComparisons).set({ answer: "other" }).where(sql`true`),
        ),
      ).rejects.toEqual(pgError(INSUFFICIENT_PRIVILEGE));
    }));

  it("recusa o próprio item e o mesmo item duas vezes na sessão", () =>
    inRollback(async (tx) => {
      const me = await createUser(tx);
      const row = await answer(tx, me);
      await expect(
        asUser(tx, me, (u) =>
          u
            .insert(ratingComparisons)
            .values({ ...row, otherTitleId: row.titleId }),
        ),
      ).rejects.toEqual(pgError(CHECK_VIOLATION));
      await asUser(tx, me, (u) => u.insert(ratingComparisons).values(row));
      await expect(
        asUser(tx, me, (u) => u.insert(ratingComparisons).values(row)),
      ).rejects.toEqual(pgError(UNIQUE_VIOLATION));
    }));
});
