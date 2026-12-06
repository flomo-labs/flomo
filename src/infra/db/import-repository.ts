import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { CatalogRef } from "@/domain/catalog/types";
import { episodeRef, movieRef } from "@/domain/import/plan";
import type {
  ImportBatchRow,
  ImportPendingRow,
  ImportRepository,
} from "@/domain/import/ports";
import type { ImportSource } from "@/domain/import/values";
import type {
  LibraryStatus,
  WatchedAtPrecision,
} from "@/domain/library/values";
import type { Tx } from "./client";
import {
  episodes,
  importBatches,
  importUnmatched,
  ratings,
  seasons,
  userEpisodeProgress,
  userTitles,
  watchEvents,
} from "./schema";

// Gravação da importação (#223). Tudo dentro do `withUser`: o RLS garante que
// a pessoa só lê e grava o que é dela. As escritas nunca sobrescrevem
// (`on conflict do nothing`); o desfazer só apaga o que o lote criou.

function toBatch(r: typeof importBatches.$inferSelect): ImportBatchRow {
  return {
    id: r.id,
    source: r.source as ImportSource,
    fileFormat: r.fileFormat,
    status: r.status as ImportBatchRow["status"],
    importedCount: r.importedCount,
    mergedCount: r.mergedCount,
    ignoredCount: r.ignoredCount,
    unmatchedCount: r.unmatchedCount,
    createdAt: r.createdAt,
    finishedAt: r.finishedAt,
    undoneAt: r.undoneAt,
  };
}

function toPending(r: typeof importUnmatched.$inferSelect): ImportPendingRow {
  return {
    id: r.id,
    batchId: r.batchId,
    kind: r.kind as ImportPendingRow["kind"],
    rawTitle: r.rawTitle,
    year: r.year,
    seasonNumber: r.seasonNumber,
    episodeNumber: r.episodeNumber,
    reason: r.reason as ImportPendingRow["reason"],
    resolution: r.resolution as ImportPendingRow["resolution"],
    watchedAt: r.watchedAt,
    watchedAtPrecision: r.watchedAtPrecision as WatchedAtPrecision | null,
    ratingHalfStars: r.ratingHalfStars,
    watched: r.watched,
    watchlist: r.watchlist,
    seriesState: r.seriesState as ImportPendingRow["seriesState"],
    candidates: Array.isArray(r.candidates)
      ? (r.candidates as ImportPendingRow["candidates"])
      : [],
    preselected: (r.preselected as CatalogRef | null) ?? null,
  };
}

export function createImportRepository(tx: Tx): ImportRepository {
  return {
    async createBatch(userId, source, fileFormat) {
      const [row] = await tx
        .insert(importBatches)
        .values({ userId, source, fileFormat })
        .returning({ id: importBatches.id });
      return row.id;
    },

    async lockBatch(userId, batchId) {
      const [row] = await tx
        .select()
        .from(importBatches)
        .where(
          and(eq(importBatches.id, batchId), eq(importBatches.userId, userId)),
        )
        .for("update");
      return row ? toBatch(row) : null;
    },

    async addBatchCounts(userId, batchId, c) {
      await tx
        .update(importBatches)
        .set({
          importedCount: sql`${importBatches.importedCount} + ${c.imported}`,
          mergedCount: sql`${importBatches.mergedCount} + ${c.merged}`,
          ignoredCount: sql`${importBatches.ignoredCount} + ${c.ignored}`,
          unmatchedCount: sql`${importBatches.unmatchedCount} + ${c.unmatched}`,
        })
        .where(
          and(eq(importBatches.id, batchId), eq(importBatches.userId, userId)),
        );
    },

    async finishBatch(userId, batchId) {
      await tx
        .update(importBatches)
        .set({ status: "applied", finishedAt: sql`now()` })
        .where(
          and(eq(importBatches.id, batchId), eq(importBatches.userId, userId)),
        );
    },

    async listBatches(userId, limit) {
      const rows = await tx
        .select()
        .from(importBatches)
        .where(eq(importBatches.userId, userId))
        .orderBy(desc(importBatches.createdAt))
        .limit(limit);
      return rows.map(toBatch);
    },

    async findEpisodeIds(titleId, wanted) {
      const out = new Map<string, string>();
      if (wanted.length === 0) return out;
      const seasonNumbers = [...new Set(wanted.map((w) => w.season))];
      const rows = await tx
        .select({
          id: episodes.id,
          season: seasons.seasonNumber,
          number: episodes.episodeNumber,
        })
        .from(episodes)
        .innerJoin(seasons, eq(seasons.id, episodes.seasonId))
        .where(
          and(
            eq(seasons.titleId, titleId),
            inArray(seasons.seasonNumber, seasonNumbers),
          ),
        );
      for (const r of rows) out.set(`${r.season}:${r.number}`, r.id);
      return out;
    },

    async findWatchedEpisodeIds(userId, episodeIds) {
      if (episodeIds.length === 0) return new Set();
      const rows = await tx
        .select({ id: userEpisodeProgress.episodeId })
        .from(userEpisodeProgress)
        .where(
          and(
            eq(userEpisodeProgress.userId, userId),
            inArray(userEpisodeProgress.episodeId, [...episodeIds]),
          ),
        );
      return new Set(rows.map((r) => r.id));
    },

    async findWatchedMovieTitleIds(userId, titleIds) {
      if (titleIds.length === 0) return new Set();
      const rows = await tx
        .selectDistinct({ id: watchEvents.titleId })
        .from(watchEvents)
        .where(
          and(
            eq(watchEvents.userId, userId),
            isNull(watchEvents.episodeId),
            inArray(watchEvents.titleId, [...titleIds]),
          ),
        );
      return new Set(rows.map((r) => r.id));
    },

    async findLibraryEntries(userId, titleIds) {
      const out = new Map<
        string,
        { status: LibraryStatus; importBatchId: string | null }
      >();
      if (titleIds.length === 0) return out;
      const rows = await tx
        .select({
          titleId: userTitles.titleId,
          status: userTitles.status,
          importBatchId: userTitles.importBatchId,
        })
        .from(userTitles)
        .where(
          and(
            eq(userTitles.userId, userId),
            inArray(userTitles.titleId, [...titleIds]),
          ),
        );
      for (const r of rows) {
        out.set(r.titleId, {
          status: r.status as LibraryStatus,
          importBatchId: r.importBatchId,
        });
      }
      return out;
    },

    async insertLibraryEntries(userId, batchId, rows) {
      if (rows.length === 0) return;
      await tx
        .insert(userTitles)
        .values(
          rows.map((r) => ({
            userId,
            titleId: r.titleId,
            status: r.status,
            importBatchId: batchId,
          })),
        )
        .onConflictDoNothing();
    },

    async updateLibraryStatus(userId, titleId, status, replaceable) {
      await tx
        .update(userTitles)
        .set({ status })
        .where(
          and(
            eq(userTitles.userId, userId),
            eq(userTitles.titleId, titleId),
            inArray(userTitles.status, [...replaceable]),
          ),
        );
    },

    async insertProgress(userId, batchId, rows) {
      if (rows.length === 0) return;
      await tx
        .insert(userEpisodeProgress)
        // `title_id` é refeito pelo trigger a partir do episódio.
        .values(
          rows.map((r) => ({
            userId,
            titleId: r.titleId,
            episodeId: r.episodeId,
            watchedAt: r.watchedAt,
            importBatchId: batchId,
          })),
        )
        .onConflictDoNothing();
    },

    async insertEvents(userId, batchId, source, events) {
      if (events.length === 0) return;
      await tx
        .insert(watchEvents)
        .values(
          events.map((e) => ({
            userId,
            titleId: e.titleId,
            episodeId: e.episodeId,
            watchedAt: e.watchedAt,
            watchedAtPrecision: e.precision,
            source,
            importBatchId: batchId,
            externalRef: e.externalRef,
            ratingHalfStars: e.halfStars,
            createdAt: sql`clock_timestamp()`,
          })),
        )
        .onConflictDoNothing();
    },

    async insertRatingsIfAbsent(userId, rows) {
      const created = new Set<string>();
      for (const r of rows) {
        const inserted = await tx
          .insert(ratings)
          .values({
            userId,
            titleId: r.titleId,
            episodeId: r.episodeId,
            halfStars: r.halfStars,
          })
          .onConflictDoNothing()
          .returning({ id: ratings.id });
        if (inserted.length > 0) {
          created.add(
            r.episodeId ? episodeRef(r.episodeId) : movieRef(r.titleId),
          );
        }
      }
      return created;
    },

    async insertPending(userId, batchId, rows) {
      if (rows.length === 0) return;
      await tx.insert(importUnmatched).values(
        rows.map((r) => ({
          userId,
          batchId,
          kind: r.kind,
          rawTitle: r.rawTitle,
          year: r.year,
          seasonNumber: r.seasonNumber,
          episodeNumber: r.episodeNumber,
          reason: r.reason,
          watchedAt: r.watchedAt,
          watchedAtPrecision: r.watchedAtPrecision,
          ratingHalfStars: r.ratingHalfStars,
          watched: r.watched,
          watchlist: r.watchlist,
          seriesState: r.seriesState,
          candidates: r.candidates,
          preselected: r.preselected,
        })),
      );
    },

    async listPending(userId, batchId, resolution) {
      const rows = await tx
        .select()
        .from(importUnmatched)
        .where(
          and(
            eq(importUnmatched.userId, userId),
            eq(importUnmatched.batchId, batchId),
            eq(importUnmatched.resolution, resolution),
          ),
        )
        .orderBy(importUnmatched.createdAt, importUnmatched.id);
      return rows.map(toPending);
    },

    async findPending(userId, id) {
      const [row] = await tx
        .select()
        .from(importUnmatched)
        .where(
          and(eq(importUnmatched.id, id), eq(importUnmatched.userId, userId)),
        )
        .for("update");
      return row ? toPending(row) : null;
    },

    async setPendingResolution(userId, id, resolution) {
      await tx
        .update(importUnmatched)
        .set({ resolution })
        .where(
          and(eq(importUnmatched.id, id), eq(importUnmatched.userId, userId)),
        );
    },

    async undoBatch(userId, batchId) {
      // 1. Notas que o lote criou: as que ainda valem o que o lote gravou.
      //    Nota que a pessoa trocou depois fica.
      await tx.execute(sql`
        delete from ${ratings} r
        using ${watchEvents} w
        where w.user_id = ${userId}
          and w.import_batch_id = ${batchId}
          and w.rating_half_stars is not null
          and r.user_id = w.user_id
          and r.half_stars = w.rating_half_stars
          and (
            (w.episode_id is not null and r.episode_id = w.episode_id)
            or (w.episode_id is null and r.episode_id is null and r.title_id = w.title_id)
          )
      `);
      // 2. Histórico e progresso do lote.
      const events = await tx
        .delete(watchEvents)
        .where(
          and(
            eq(watchEvents.userId, userId),
            eq(watchEvents.importBatchId, batchId),
          ),
        )
        .returning({
          titleId: watchEvents.titleId,
          episodeId: watchEvents.episodeId,
        });
      const progress = await tx
        .delete(userEpisodeProgress)
        .where(
          and(
            eq(userEpisodeProgress.userId, userId),
            eq(userEpisodeProgress.importBatchId, batchId),
          ),
        )
        .returning({ id: userEpisodeProgress.episodeId });

      // 3. Títulos que o lote pôs na biblioteca somem se nada mais os
      //    sustenta (episódio ou registro de filme de fora do lote).
      const own = await tx
        .select({ titleId: userTitles.titleId })
        .from(userTitles)
        .where(
          and(
            eq(userTitles.userId, userId),
            eq(userTitles.importBatchId, batchId),
          ),
        );
      let removedTitles = 0;
      for (const { titleId } of own) {
        const [ep] = await tx
          .select({ id: userEpisodeProgress.episodeId })
          .from(userEpisodeProgress)
          .where(
            and(
              eq(userEpisodeProgress.userId, userId),
              eq(userEpisodeProgress.titleId, titleId),
            ),
          )
          .limit(1);
        const [ev] = await tx
          .select({ id: watchEvents.id })
          .from(watchEvents)
          .where(
            and(
              eq(watchEvents.userId, userId),
              eq(watchEvents.titleId, titleId),
            ),
          )
          .limit(1);
        if (ep || ev) {
          // Ainda tem histórico de fora do lote: o título fica, sem a marca.
          await tx
            .update(userTitles)
            .set({ importBatchId: null })
            .where(
              and(
                eq(userTitles.userId, userId),
                eq(userTitles.titleId, titleId),
              ),
            );
        } else {
          await tx
            .delete(userTitles)
            .where(
              and(
                eq(userTitles.userId, userId),
                eq(userTitles.titleId, titleId),
              ),
            );
          removedTitles += 1;
        }
      }
      // 4. Filme que já estava na biblioteca e foi para "Assistido" por este
      //    lote, sem nenhum outro registro: volta a "Quero ver".
      const movieTitleIds = [
        ...new Set(
          events.filter((e) => e.episodeId === null).map((e) => e.titleId),
        ),
      ];
      if (movieTitleIds.length > 0) {
        const stillWatched = await tx
          .select({ id: watchEvents.titleId })
          .from(watchEvents)
          .where(
            and(
              eq(watchEvents.userId, userId),
              isNull(watchEvents.episodeId),
              inArray(watchEvents.titleId, movieTitleIds),
            ),
          );
        const keep = new Set(stillWatched.map((r) => r.id));
        const revert = movieTitleIds.filter((id) => !keep.has(id));
        if (revert.length > 0) {
          await tx
            .update(userTitles)
            .set({ status: "watchlist" })
            .where(
              and(
                eq(userTitles.userId, userId),
                inArray(userTitles.titleId, revert),
                eq(userTitles.status, "watched"),
              ),
            );
        }
      }
      // 5. A fila de pendências do lote e o próprio lote.
      await tx
        .delete(importUnmatched)
        .where(
          and(
            eq(importUnmatched.userId, userId),
            eq(importUnmatched.batchId, batchId),
          ),
        );
      await tx
        .update(importBatches)
        .set({ status: "undone", undoneAt: sql`now()` })
        .where(
          and(eq(importBatches.id, batchId), eq(importBatches.userId, userId)),
        );
      return events.length + progress.length + removedTitles;
    },
  };
}
