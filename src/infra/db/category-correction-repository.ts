import { eq, sql } from "drizzle-orm";
import type { TitleCategory } from "@/contracts/catalog";
import type { CategoryCorrectionRepository } from "@/domain/catalog/category-corrections";
import type { Tx } from "./client";
import { titleCategoryCorrections, titles } from "./schema";

// Recebe a transação do `withUser` (ADR-003): o RLS só deixa admin escrever
// em `title_category_corrections` (migration 0118).
export function createCategoryCorrectionRepository(
  tx: Tx,
): CategoryCorrectionRepository {
  return {
    async isAdmin() {
      const [row] = await tx.execute<{ ok: boolean }>(
        sql`select app.is_admin() as ok`,
      );
      return row?.ok === true;
    },

    async readTitleCategory(titleId) {
      const [row] = await tx
        .select({
          mediaType: titles.mediaType,
          automatic: titles.category,
          correction: titleCategoryCorrections.category,
        })
        .from(titles)
        .leftJoin(
          titleCategoryCorrections,
          eq(titleCategoryCorrections.titleId, titles.id),
        )
        .where(eq(titles.id, titleId));
      if (!row) return null;
      return {
        mediaType: row.mediaType as "movie" | "tv",
        automatic: row.automatic as TitleCategory | null,
        correction: row.correction as TitleCategory | null,
      };
    },

    async saveCorrection(titleId, category) {
      if (category === null) {
        await tx
          .delete(titleCategoryCorrections)
          .where(eq(titleCategoryCorrections.titleId, titleId));
        return;
      }
      await tx
        .insert(titleCategoryCorrections)
        .values({ titleId, category })
        .onConflictDoUpdate({
          target: titleCategoryCorrections.titleId,
          set: { category },
        });
    },
  };
}
