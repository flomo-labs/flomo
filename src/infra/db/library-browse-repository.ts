import { type SQL, sql } from "drizzle-orm";
import type { LibraryBrowseRepository } from "@/domain/library/browse-library";
import type { LibraryStatus } from "@/domain/library/values";
import type { Tx } from "./client";
import {
  nextEpisodeByTitle,
  seriesProgressByTitle,
  toLibraryItem,
} from "./library-repository";
import { titles, titleTranslations, userTitles, watchEvents } from "./schema";

type Row = {
  titleId: string;
  mediaType: string;
  status: string;
  titleStatus: string | null;
  originalTitle: string;
  title: string | null;
  posterPath: string | null;
  sortAt: string;
  updatedAt: string;
};

// Títulos da biblioteca do usuário que passam nas condições, com as duas datas
// que dão a ordem (a mesma de `listLibrary`).
function libraryRows(userId: string, locale: string, filters: SQL[]) {
  const where = sql.join(
    [sql`${userTitles.userId} = ${userId}`, ...filters],
    sql` and `,
  );
  return sql`
    select
      ${userTitles.titleId} as title_id,
      ${titles.mediaType} as media_type,
      ${userTitles.status} as status,
      ${titles.status} as title_status,
      ${titles.originalTitle} as original_title,
      ${titleTranslations.title} as title,
      ${titleTranslations.posterPath} as poster_path,
      coalesce((
        select max(${watchEvents.createdAt}) from ${watchEvents}
        where ${watchEvents.userId} = ${userTitles.userId}
          and ${watchEvents.titleId} = ${userTitles.titleId}
      ), '-infinity'::timestamptz) as sort_at,
      ${userTitles.updatedAt} as updated_at
    from ${userTitles}
    join ${titles} on ${titles.id} = ${userTitles.titleId}
    left join ${titleTranslations}
      on ${titleTranslations.titleId} = ${titles.id}
      and ${titleTranslations.locale} = ${locale}
    where ${where}`;
}

const COLUMNS = sql`
  title_id as "titleId", media_type as "mediaType", status,
  title_status as "titleStatus", original_title as "originalTitle", title,
  poster_path as "posterPath", sort_at::text as "sortAt",
  updated_at::text as "updatedAt"`;

const ORDER = sql`sort_at desc, updated_at desc, title_id desc`;

async function toItems(tx: Tx, userId: string, today: string, rows: Row[]) {
  const seriesIds = rows
    .filter((r) => r.mediaType === "tv")
    .map((r) => r.titleId);
  const progress = await seriesProgressByTitle(tx, userId, seriesIds, today);
  const next = await nextEpisodeByTitle(tx, userId, seriesIds, today);
  return rows.map((r) => toLibraryItem(r, progress, next));
}

// Leituras em partes da própria Biblioteca (#1050). Recebe a transação do
// `withUser` (ADR-003). O progresso das séries é calculado só para os títulos
// devolvidos.
export function createLibraryBrowseRepository(tx: Tx): LibraryBrowseRepository {
  return {
    async overview(userId, locale, today, { mediaType, perGroup }) {
      const filters = [sql`not ${userTitles.hidden}`];
      if (mediaType) filters.push(sql`${titles.mediaType} = ${mediaType}`);
      const rows = [
        ...(await tx.execute<Row & { total: number }>(sql`
          with ranked as (
            select
              items.*,
              row_number() over (
                partition by media_type, status order by ${ORDER}
              ) as position,
              count(*) over (partition by media_type, status) as total
            from (${libraryRows(userId, locale, filters)}) items
          )
          select ${COLUMNS}, total::integer as total
          from ranked
          where position <= ${perGroup}
          order by media_type, status, position`)),
      ];
      const items = await toItems(tx, userId, today, rows);
      const groups = new Map<
        string,
        Awaited<ReturnType<LibraryBrowseRepository["overview"]>>[number]
      >();
      rows.forEach((row, index) => {
        const item = items[index];
        const key = `${item.mediaType}:${row.status}`;
        const group = groups.get(key) ?? {
          mediaType: item.mediaType,
          status: row.status as LibraryStatus,
          total: row.total,
          items: [],
        };
        group.items.push(item);
        groups.set(key, group);
      });
      return [...groups.values()];
    },

    async page(
      userId,
      locale,
      today,
      { mediaType, status, hidden, query, limit, cursor },
    ) {
      const filters = [sql`${userTitles.hidden} = ${hidden}`];
      if (mediaType) filters.push(sql`${titles.mediaType} = ${mediaType}`);
      if (status) filters.push(sql`${userTitles.status} = ${status}`);
      if (query) {
        // `strpos`, e não `like`: "%" e "_" digitados valem como texto.
        const term = sql`app.fold_text(${query})`;
        filters.push(sql`(
          strpos(app.fold_text(${titleTranslations.title}), ${term}) > 0
          or strpos(app.fold_text(${titles.originalTitle}), ${term}) > 0
        )`);
      }
      const after = cursor
        ? sql`where (sort_at, updated_at, title_id) < (
            ${cursor.sortAt}::timestamptz,
            ${cursor.updatedAt}::timestamptz,
            ${cursor.titleId}::uuid)`
        : sql``;
      // Pede um a mais para saber se há próxima página.
      const rows = [
        ...(await tx.execute<Row>(sql`
          select ${COLUMNS}
          from (${libraryRows(userId, locale, filters)}) items
          ${after}
          order by ${ORDER}
          limit ${limit + 1}`)),
      ];
      const pageRows = rows.slice(0, limit);
      const last = pageRows.at(-1);
      return {
        items: await toItems(tx, userId, today, pageRows),
        hasMore: rows.length > limit,
        last: last
          ? {
              sortAt: last.sortAt,
              updatedAt: last.updatedAt,
              titleId: last.titleId,
            }
          : null,
      };
    },
  };
}
