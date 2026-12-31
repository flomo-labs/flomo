import { sql, type SQL } from "drizzle-orm";
import type { CatalogShelfTitle, MediaType } from "@/domain/catalog/types";
import type { Db, Tx } from "./client";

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

// A chave do acesso antecipado está liberada para todos? Sem usuário, o banco
// só diz que sim no estado `all`: serve para visitantes.
export async function featureOpenToAll(db: Db | Tx, key: string) {
  const [row] = await db.execute<{ enabled: boolean }>(
    sql`select app.feature_enabled(${key}) as enabled`,
  );
  return row?.enabled ?? false;
}
