import { and, asc, eq, sql } from "drizzle-orm";
import type { GenreCorrectionRepository } from "@/domain/catalog/genre-corrections";
import type { Tx } from "./client";
import { effectiveGenreIds } from "./effective-genres";
import { genres, titleGenreCorrections, titleGenres, titles } from "./schema";

// Recebe a transação do `withUser` (ADR-003): o RLS só deixa admin escrever
// em `title_genre_corrections` (migration 0108).
export function createGenreCorrectionRepository(
  tx: Tx,
): GenreCorrectionRepository {
  const titleExists = async (titleId: string) =>
    (
      await tx
        .select({ id: titles.id })
        .from(titles)
        .where(eq(titles.id, titleId))
    ).length > 0;

  return {
    async isAdmin() {
      const [row] = await tx.execute<{ ok: boolean }>(
        sql`select app.is_admin() as ok`,
      );
      return row?.ok === true;
    },

    async listTitleGenres(titleId) {
      if (!(await titleExists(titleId))) return null;
      const id = sql`${titleId}::uuid`;
      return tx
        .select({
          genreId: genres.id,
          name: genres.name,
          present: sql<boolean>`${genres.id} in ${effectiveGenreIds(id)}`,
          fromProvider: sql<boolean>`exists (
            select 1 from public.title_genres tg
            where tg.title_id = ${id} and tg.genre_id = "genres"."id"
          )`,
        })
        .from(genres)
        .orderBy(asc(genres.name), asc(genres.id));
    },

    // A correção só existe quando difere do provedor: voltar ao que ele manda
    // apaga a linha.
    async setTitleGenre(titleId, genreId, present) {
      const [genre] = await tx
        .select({ id: genres.id })
        .from(genres)
        .where(eq(genres.id, genreId));
      if (!genre || !(await titleExists(titleId))) return "not_found";

      const fromProvider =
        (
          await tx
            .select({ genreId: titleGenres.genreId })
            .from(titleGenres)
            .where(
              and(
                eq(titleGenres.titleId, titleId),
                eq(titleGenres.genreId, genreId),
              ),
            )
        ).length > 0;

      if (present === fromProvider) {
        await tx
          .delete(titleGenreCorrections)
          .where(
            and(
              eq(titleGenreCorrections.titleId, titleId),
              eq(titleGenreCorrections.genreId, genreId),
            ),
          );
        return "ok";
      }
      const action = present ? "add" : "remove";
      await tx
        .insert(titleGenreCorrections)
        .values({ titleId, genreId, action })
        .onConflictDoUpdate({
          target: [
            titleGenreCorrections.titleId,
            titleGenreCorrections.genreId,
          ],
          set: { action },
        });
      return "ok";
    },
  };
}
