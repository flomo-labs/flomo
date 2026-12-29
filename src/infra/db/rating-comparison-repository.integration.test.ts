import { afterAll, describe, expect, it } from "vitest";
import { compareRating } from "@/domain/rating/compare";
import type { Tx } from "./client";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";
import { createLibraryRepository } from "./library-repository";
import { createRatingComparisonRepository } from "./rating-comparison-repository";
import { ratings, titles, watchEvents } from "./schema";

// "Não sei que nota dar" contra o banco de teste, sob RLS.
afterAll(closeTestDb);

async function watchedMovie(tx: Tx, userId: string, halfStars?: number) {
  const [movie] = await tx
    .insert(titles)
    .values({ mediaType: "movie", originalTitle: `Filme ${halfStars ?? "novo"}` })
    .returning({ id: titles.id });
  await asUser(tx, userId, async (u) => {
    await u.insert(watchEvents).values({
      userId,
      titleId: movie.id,
      watchedAt: new Date(),
      watchedAtPrecision: "exact",
      source: "live",
    });
    if (halfStars) await u.insert(ratings).values({ userId, titleId: movie.id, halfStars });
  });
  return movie.id;
}

function step(tx: Tx, userId: string, input: unknown) {
  return asUser(tx, userId, (u) =>
    compareRating(
      {
        comparisons: createRatingComparisonRepository(u),
        library: createLibraryRepository(u),
      },
      { id: userId },
      input,
    ),
  );
}

describe("compareRating", () => {
  it("avisa quando há poucas notas", () =>
    inRollback(async (tx) => {
      const me = await createUser(tx);
      await watchedMovie(tx, me, 8);
      const subject = await watchedMovie(tx, me);
      const result = await step(tx, me, {
        item: { titleId: subject },
        sessionId: crypto.randomUUID(),
      });
      expect(result).toMatchObject({
        ok: true,
        value: { status: "insufficient", rated: 1, distinct: 1 },
      });
    }));

  it("pergunta, grava as respostas e sugere sem salvar nota", () =>
    inRollback(async (tx) => {
      const me = await createUser(tx);
      const ids = new Map<number, string>();
      for (const note of [2, 4, 6, 8, 10]) {
        ids.set(note, await watchedMovie(tx, me, note));
      }
      const subject = await watchedMovie(tx, me);
      const base = { item: { titleId: subject }, sessionId: crypto.randomUUID() };

      expect(await step(tx, me, base)).toMatchObject({
        ok: true,
        value: { status: "ask", round: 1, other: { titleId: ids.get(6) } },
      });
      const first = {
        ...base,
        answer: { other: { titleId: ids.get(6) }, choice: "subject" },
      };
      expect(await step(tx, me, first)).toMatchObject({
        ok: true,
        value: { status: "ask", round: 2, other: { titleId: ids.get(8) } },
      });
      // Duplo toque: a mesma resposta não conta de novo.
      expect(await step(tx, me, first)).toMatchObject({
        ok: true,
        value: { status: "ask", round: 2 },
      });
      expect(
        await step(tx, me, {
          ...base,
          answer: { other: { titleId: ids.get(8) }, choice: "same" },
        }),
      ).toEqual({ ok: true, value: { status: "done", halfStars: 8 } });
      await asUser(tx, me, async (u) => {
        expect(await u.select().from(ratings)).toHaveLength(5);
      });
    }));

  it("recusa filme não assistido e item que não foi avaliado", () =>
    inRollback(async (tx) => {
      const me = await createUser(tx);
      const other = await createUser(tx);
      for (const note of [2, 4, 6, 8, 10]) await watchedMovie(tx, me, note);
      const subject = await watchedMovie(tx, me);
      const base = { item: { titleId: subject }, sessionId: crypto.randomUUID() };

      expect(await step(tx, other, base)).toMatchObject({
        ok: false,
        error: { code: "NOT_WATCHED" },
      });
      expect(
        await step(tx, me, {
          ...base,
          answer: { other: { titleId: subject }, choice: "same" },
        }),
      ).toMatchObject({ ok: false, error: { code: "INVALID_INPUT" } });
    }));
});
