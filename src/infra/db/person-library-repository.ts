import { sql } from "drizzle-orm";
import type { Tx } from "./client";
import type {
  PersonLibraryItem,
  PersonLibraryRepository,
} from "@/domain/library/person-library";
import type { LibraryOverviewGroup } from "@/domain/library/browse-library";
import type { LibraryStatus } from "@/domain/library/values";

// Biblioteca de outra pessoa: só as funções `app.library_access` (0063) e
// `app.library_of_overview` e `app.library_of_page` (0100), que aplicam perfil, seguidor, bloqueio, idade e
// ocultos. Recebe a transação do `withUser` (ADR-003).
type Row = {
  title_id: string;
  media_type: string;
  status: string;
  title: string;
  poster_path: string | null;
  half_stars: number | null;
  progress_pct: number | null;
  series_ended: boolean | null;
};

function toItem(r: Row): PersonLibraryItem {
  return {
    titleId: r.title_id,
    mediaType: r.media_type === "movie" ? "movie" : "tv",
    status: r.status as LibraryStatus,
    title: r.title,
    posterPath: r.poster_path,
    halfStars: r.half_stars,
    progressPercent: r.progress_pct,
    seriesEnded: r.series_ended === true,
  };
}

export function createPersonLibraryRepository(tx: Tx): PersonLibraryRepository {
  return {
    async getAccess(ownerId) {
      const [row] = await tx.execute<{
        can_view: boolean;
        show_ratings: boolean;
      }>(sql`select * from app.library_access(${ownerId}::uuid)`);
      return {
        canView: row?.can_view ?? false,
        showRatings: row?.show_ratings ?? false,
      };
    },

    async overview(ownerId, locale, { mediaType, perGroup }) {
      const rows = await tx.execute<
        Row & { total: number }
      >(sql`select * from app.library_of_overview(
        ${ownerId}::uuid,
        ${locale},
        ${mediaType ?? null}::text,
        ${perGroup}::integer
      )`);
      const groups = new Map<string, LibraryOverviewGroup<PersonLibraryItem>>();
      for (const r of rows) {
        const item = toItem(r);
        const key = `${item.mediaType}:${item.status}`;
        const group = groups.get(key) ?? {
          mediaType: item.mediaType,
          status: item.status,
          total: r.total,
          items: [],
        };
        group.items.push(item);
        groups.set(key, group);
      }
      return [...groups.values()];
    },

    async page(ownerId, locale, { mediaType, status, query, limit, cursor }) {
      const rows = await tx.execute<
        Row & { cursor_sort: string; cursor_updated: string }
      >(sql`select * from app.library_of_page(
        ${ownerId}::uuid,
        ${locale},
        ${mediaType ?? null}::text,
        ${status ?? null}::text,
        ${query ?? null}::text,
        ${limit + 1}::integer,
        ${cursor?.sortAt ?? null}::timestamptz,
        ${cursor?.updatedAt ?? null}::timestamptz,
        ${cursor?.titleId ?? null}::uuid
      )`);
      // Pede um a mais para saber se há próxima página (o banco limita a 100).
      const hasMore = rows.length > limit;
      const pageRows = rows.slice(0, limit);
      const last = pageRows.at(-1);
      return {
        items: pageRows.map(toItem),
        hasMore,
        last: last
          ? {
              sortAt: last.cursor_sort,
              updatedAt: last.cursor_updated,
              titleId: last.title_id,
            }
          : null,
      };
    },
  };
}
