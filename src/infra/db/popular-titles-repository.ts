import { sql } from "drizzle-orm";
import type { MediaType } from "@/domain/catalog/types";
import type { Db, Tx } from "./client";

export type PopularTitle = {
  titleId: string;
  name: string;
  posterPath: string;
  mediaType: MediaType;
};

type Row = {
  title_id: string;
  title_name: string;
  poster_path: string;
  media_type: MediaType;
};

// "Populares no Flomo" (#1199). Roda como `flomo_app`, fora de `withUser`: a
// função do banco só devolve a lista agregada, igual para todo mundo.
export async function listPopularTitles(
  db: Db | Tx,
  limit: number,
): Promise<PopularTitle[]> {
  const rows = await db.execute<Row>(
    sql`select * from app.popular_titles(${limit}::integer)`,
  );
  return [...rows].map((r) => ({
    titleId: r.title_id,
    name: r.title_name,
    posterPath: r.poster_path,
    mediaType: r.media_type,
  }));
}
