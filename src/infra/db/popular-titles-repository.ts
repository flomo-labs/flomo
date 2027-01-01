import { and, eq, inArray, sql, type SQL } from "drizzle-orm";
import type { CatalogShelfTitle, MediaType } from "@/domain/catalog/types";
import type { Db, Tx } from "./client";
import { externalIds } from "./schema";

type Row = {
  title_id: string;
  title_name: string;
  poster_path: string;
  media_type: MediaType;
};

// Listas agregadas do Explorar (#1199, #1203). Rodam como `flomo_app`, fora de
// `withUser`: as funções do banco só devolvem contagens agregadas, iguais para
// todo mundo.
async function read(db: Db | Tx, query: SQL): Promise<CatalogShelfTitle[]> {
  const rows = await db.execute<Row>(query);
  return [...rows].map((r) => ({
    titleId: r.title_id,
    name: r.title_name,
    posterPath: r.poster_path,
    mediaType: r.media_type,
  }));
}

export function listPopularTitles(db: Db | Tx, limit: number) {
  return read(db, sql`select * from app.popular_titles(${limit}::integer)`);
}

export function listAlsoWatched(db: Db | Tx, titleId: string, limit: number) {
  return read(
    db,
    sql`select * from app.also_watched(${titleId}::uuid, ${limit}::integer)`,
  );
}

// Referência do provedor de títulos do catálogo, para agir sobre eles a partir
// das listas (o "+" do Descobrir, #1234).
export async function listProviderRefs(
  db: Db,
  titleIds: string[],
  provider = "tmdb",
) {
  if (titleIds.length === 0) return [];
  return db
    .select({
      titleId: externalIds.entityId,
      mediaType: externalIds.entityType,
      externalId: externalIds.externalId,
    })
    .from(externalIds)
    .where(
      and(
        eq(externalIds.provider, provider),
        inArray(externalIds.entityId, titleIds),
        inArray(externalIds.entityType, ["movie", "tv"]),
      ),
    );
}
