import { sql, type SQL } from "drizzle-orm";

// Gêneros que valem para um título: os do provedor (`title_genres`) mais os
// acrescentados e menos os retirados por quem administra
// (`title_genre_corrections`, #468). A mesma conta está em `app.stats_genres`
// (migration 0108). Devolve um subselect para usar com `in`.
export function effectiveGenreIds(titleId: SQL): SQL {
  return sql`(
    (
      select tg.genre_id from public.title_genres tg
      where tg.title_id = ${titleId}
      union
      select c.genre_id from public.title_genre_corrections c
      where c.title_id = ${titleId} and c.action = 'add'
    )
    except
    select c.genre_id from public.title_genre_corrections c
    where c.title_id = ${titleId} and c.action = 'remove'
  )`;
}
