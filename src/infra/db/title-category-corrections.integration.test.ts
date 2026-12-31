import { eq, sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { providerTitle } from "@/domain/catalog/test-fakes";
import { createCatalogStore } from "./catalog-repository";
import { createCategoryCorrectionRepository } from "./category-correction-repository";
import type { Tx } from "./client";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";
import { titleCategoryCorrections, titles, userRoles } from "./schema";

// Categoria do título e correções (migration 0118, #92): quem lê, quem
// escreve e quais valores são aceitos.
afterAll(closeTestDb);

const INSUFFICIENT_PRIVILEGE = "42501";
const CHECK_VIOLATION = "23514";

function pgError(code: string) {
  return expect.objectContaining({ cause: expect.objectContaining({ code }) });
}

async function fixture(tx: Tx) {
  const admin = await createUser(tx);
  const comum = await createUser(tx);
  await tx.insert(userRoles).values({ userId: admin, role: "admin" });
  const [title] = await tx
    .insert(titles)
    .values({ mediaType: "tv", originalTitle: "Série de Teste" })
    .returning({ id: titles.id });
  return {
    admin,
    comum,
    titleId: title.id,
    row: { titleId: title.id, category: "anime" },
  };
}

describe("correções de categoria", () => {
  it("admin grava, troca e apaga, e qualquer pessoa logada lê", () =>
    inRollback(async (tx) => {
      const { admin, comum, titleId, row } = await fixture(tx);
      const where = eq(titleCategoryCorrections.titleId, titleId);
      await asUser(tx, admin, (utx) =>
        utx.insert(titleCategoryCorrections).values(row),
      );
      await asUser(tx, admin, (utx) =>
        utx
          .update(titleCategoryCorrections)
          .set({ category: "soap_opera" })
          .where(where),
      );
      const lido = await asUser(tx, comum, (utx) =>
        utx.select().from(titleCategoryCorrections).where(where),
      );
      expect(lido.map((r) => r.category)).toEqual(["soap_opera"]);
      await asUser(tx, admin, (utx) =>
        utx.delete(titleCategoryCorrections).where(where),
      );
      expect(
        await tx.select().from(titleCategoryCorrections).where(where),
      ).toEqual([]);
    }));

  it("pessoa comum não grava, não troca e não apaga", () =>
    inRollback(async (tx) => {
      const { comum, titleId, row } = await fixture(tx);
      await expect(
        tx.transaction((sp) =>
          asUser(sp, comum, (utx) =>
            utx.insert(titleCategoryCorrections).values(row),
          ),
        ),
      ).rejects.toEqual(pgError(INSUFFICIENT_PRIVILEGE));
      await tx.insert(titleCategoryCorrections).values(row);
      await asUser(tx, comum, async (utx) => {
        await utx.update(titleCategoryCorrections).set({ category: "series" });
        await utx.delete(titleCategoryCorrections);
      });
      const depois = await tx
        .select()
        .from(titleCategoryCorrections)
        .where(eq(titleCategoryCorrections.titleId, titleId));
      expect(depois.map((r) => r.category)).toEqual(["anime"]);
    }));

  it("anon não lê", () =>
    inRollback(async (tx) => {
      await expect(
        tx.transaction(async (sp) => {
          await sp.execute(sql`set local role anon`);
          await sp.select().from(titleCategoryCorrections);
        }),
      ).rejects.toEqual(pgError(INSUFFICIENT_PRIVILEGE));
    }));

  it("recusa categoria fora da lista, no título e na correção", () =>
    inRollback(async (tx) => {
      const { titleId } = await fixture(tx);
      await expect(
        tx.transaction((sp) =>
          sp
            .update(titles)
            .set({ category: "reality" })
            .where(eq(titles.id, titleId)),
        ),
      ).rejects.toEqual(pgError(CHECK_VIOLATION));
      await expect(
        tx.transaction((sp) =>
          sp
            .insert(titleCategoryCorrections)
            .values({ titleId, category: "reality" }),
        ),
      ).rejects.toEqual(pgError(CHECK_VIOLATION));
    }));

  it("a página do título usa a correção, que sobrevive a uma nova leitura", () =>
    inRollback(async (tx) => {
      const { admin } = await fixture(tx);
      const store = createCatalogStore(tx, "teste");
      const fetchedAt = new Date("2030-01-01T00:00:00Z");
      const titleId = await store.writeTitle(providerTitle(), fetchedAt);
      const read = async () =>
        (await store.readTitle(titleId, "pt-BR"))?.value.title.category;
      const save = (category: "anime" | null) =>
        asUser(tx, admin, (utx) =>
          createCategoryCorrectionRepository(utx).saveCorrection(
            titleId,
            category,
          ),
        );

      expect(await read()).toBe("series");
      await save("anime");
      await store.writeTitle(providerTitle(), fetchedAt);
      expect(await read()).toBe("anime");
      await save(null);
      expect(await read()).toBe("series");
    }));
});
