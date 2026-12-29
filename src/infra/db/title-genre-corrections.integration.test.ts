import { and, eq, sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import type { Tx } from "./client";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";
import { genres, titleGenreCorrections, titles, userRoles } from "./schema";

// Correções de gênero (migration 0108, #468): quem lê, quem escreve.
afterAll(closeTestDb);

const INSUFFICIENT_PRIVILEGE = "42501";

function pgError(code: string) {
  return expect.objectContaining({ cause: expect.objectContaining({ code }) });
}

async function fixture(tx: Tx) {
  const admin = await createUser(tx);
  const comum = await createUser(tx);
  await tx.insert(userRoles).values({ userId: admin, role: "admin" });
  const [title] = await tx
    .insert(titles)
    .values({ mediaType: "movie", originalTitle: "Filme de Teste" })
    .returning({ id: titles.id });
  const [genre] = await tx
    .insert(genres)
    .values({ name: "Gênero de Teste" })
    .returning({ id: genres.id });
  return {
    admin,
    comum,
    row: { titleId: title.id, genreId: genre.id, action: "add" },
  };
}

describe("correções de gênero", () => {
  it("admin grava, troca e apaga, e qualquer pessoa logada lê", () =>
    inRollback(async (tx) => {
      const { admin, comum, row } = await fixture(tx);
      const where = and(
        eq(titleGenreCorrections.titleId, row.titleId),
        eq(titleGenreCorrections.genreId, row.genreId),
      );
      await asUser(tx, admin, (utx) =>
        utx.insert(titleGenreCorrections).values(row),
      );
      await asUser(tx, admin, (utx) =>
        utx
          .update(titleGenreCorrections)
          .set({ action: "remove" })
          .where(where),
      );
      const lido = await asUser(tx, comum, (utx) =>
        utx.select().from(titleGenreCorrections).where(where),
      );
      expect(lido.map((r) => r.action)).toEqual(["remove"]);
      await asUser(tx, admin, (utx) =>
        utx.delete(titleGenreCorrections).where(where),
      );
      expect(
        await tx.select().from(titleGenreCorrections).where(where),
      ).toEqual([]);
    }));

  it("pessoa comum não grava, não troca e não apaga", () =>
    inRollback(async (tx) => {
      const { comum, row } = await fixture(tx);
      await expect(
        tx.transaction((sp) =>
          asUser(sp, comum, (utx) =>
            utx.insert(titleGenreCorrections).values(row),
          ),
        ),
      ).rejects.toEqual(pgError(INSUFFICIENT_PRIVILEGE));
      await tx.insert(titleGenreCorrections).values(row);
      await asUser(tx, comum, async (utx) => {
        await utx.update(titleGenreCorrections).set({ action: "remove" });
        await utx.delete(titleGenreCorrections);
      });
      const depois = await tx
        .select()
        .from(titleGenreCorrections)
        .where(eq(titleGenreCorrections.titleId, row.titleId));
      expect(depois.map((r) => r.action)).toEqual(["add"]);
    }));

  it("anon não lê", () =>
    inRollback(async (tx) => {
      await expect(
        tx.transaction(async (sp) => {
          await sp.execute(sql`set local role anon`);
          await sp.select().from(titleGenreCorrections);
        }),
      ).rejects.toEqual(pgError(INSUFFICIENT_PRIVILEGE));
    }));
});
