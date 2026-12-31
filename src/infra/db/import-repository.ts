import {
  boolean,
  integer,
  jsonb,
  pgTable,
  smallint,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import {
  and,
  desc,
  eq,
  gte,
  inArray,
  isNull,
  lt,
  ne,
  or,
  sql,
} from "drizzle-orm";
import { z } from "zod";
import { importWatchSchema, type ImportWatch } from "@/contracts/import";
import type { CatalogRef } from "@/domain/catalog/types";
import { episodeRef, movieRef, type WatchedItem } from "@/domain/import/plan";
import type {
  ImportBatchRow,
  ImportPendingRow,
  ImportRepository,
  NewImportEvent,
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
  importChanges,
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

// O jsonb é conferido de novo na leitura; o que não vale vira sem repetição.
function extraWatchesOf(value: unknown): ImportWatch[] | null {
  const parsed = z.array(importWatchSchema).safeParse(value);
  return parsed.success && parsed.data.length > 0 ? parsed.data : null;
}

function toPending(r: typeof importUnmatched.$inferSelect): ImportPendingRow {
  return {
    id: r.id,
    batchId: r.batchId,
    kind: r.kind as ImportPendingRow["kind"],
    rawTitle: r.rawTitle,
    seriesTvdb: r.seriesTvdb ?? null,
    year: r.year,
    seasonNumber: r.seasonNumber,
    episodeNumber: r.episodeNumber,
    reason: r.reason as ImportPendingRow["reason"],
    resolution: r.resolution as ImportPendingRow["resolution"],
    watchedAt: r.watchedAt,
    watchedAtPrecision: r.watchedAtPrecision as WatchedAtPrecision | null,
    ratingHalfStars: r.ratingHalfStars,
    extraWatches: extraWatchesOf(r.extraWatches),
    watched: r.watched,
    watchlist: r.watchlist,
    seriesState: r.seriesState as ImportPendingRow["seriesState"],
    candidates: Array.isArray(r.candidates)
      ? (r.candidates as ImportPendingRow["candidates"])
      : [],
    preselected: (r.preselected as CatalogRef | null) ?? null,
  };
}

// Temporário (#582): a migration 0111 e o código sobem juntos, e por alguns
// minutos a coluna `series_tvdb` pode não existir. Sai depois de publicada.
const importUnmatchedSemSerie = pgTable("import_unmatched", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull(),
  batchId: uuid("batch_id").notNull(),
  kind: text("kind").notNull(),
  rawTitle: text("raw_title").notNull(),
  year: smallint("year"),
  seasonNumber: smallint("season_number"),
  episodeNumber: integer("episode_number"),
  reason: text("reason").notNull(),
  resolution: text("resolution").notNull().default("pending"),
  watchedAt: timestamp("watched_at", { withTimezone: true }),
  watchedAtPrecision: text("watched_at_precision"),
  ratingHalfStars: smallint("rating_half_stars"),
  watched: boolean("watched"),
  watchlist: boolean("watchlist"),
  seriesState: text("series_state"),
  candidates: jsonb("candidates"),
  preselected: jsonb("preselected"),
  extraWatches: jsonb("extra_watches"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

let hasSeriesColumn = false;

export async function unmatchedTable(tx: Tx): Promise<typeof importUnmatched> {
  if (!hasSeriesColumn) {
    const found = await tx.execute(
      sql`select 1 from pg_attribute where attrelid = 'public.import_unmatched'::regclass and attname = 'series_tvdb' and not attisdropped`,
    );
    hasSeriesColumn = found.length > 0;
  }
  // Mesmas colunas, menos a nova: quem lê trata a falta dela como vazio.
  return hasSeriesColumn
    ? importUnmatched
    : (importUnmatchedSemSerie as unknown as typeof importUnmatched);
}

// Instante anterior ao primeiro registro do item; `steps` mantém a ordem
// entre os que entram juntos.
function beforeFirstRecord(userId: string, e: NewImportEvent, steps: number) {
  const item = e.episodeId
    ? eq(watchEvents.episodeId, e.episodeId)
    : and(eq(watchEvents.titleId, e.titleId), isNull(watchEvents.episodeId));
  return sql`coalesce((
    select min(${watchEvents.createdAt}) from ${watchEvents}
    where ${and(eq(watchEvents.userId, userId), item)}
  ), clock_timestamp()) - make_interval(secs => ${steps}::int / 1000.0)`;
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

    async listPendingBatchIds(userId) {
      const rows = await tx
        .selectDistinct({ batchId: importUnmatched.batchId })
        .from(importUnmatched)
        .where(
          and(
            eq(importUnmatched.userId, userId),
            eq(importUnmatched.resolution, "pending"),
          ),
        );
      return rows.map((r) => r.batchId);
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

    async countBatchesSince(userId, since) {
      const [row] = await tx
        .select({ n: sql<number>`count(*)::int` })
        .from(importBatches)
        .where(
          and(
            eq(importBatches.userId, userId),
            gte(importBatches.createdAt, since),
          ),
        );
      return row?.n ?? 0;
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
          events.map((e, i) => ({
            userId,
            titleId: e.titleId,
            episodeId: e.episodeId,
            watchedAt: e.watchedAt,
            watchedAtPrecision: e.precision,
            source,
            importBatchId: batchId,
            externalRef: e.externalRef,
            ratingHalfStars: e.halfStars,
            // A ordem de criação define o registro atual do item: a vez
            // antiga entra antes de tudo o que já existe, na ordem da lista.
            createdAt: e.beforeExisting
              ? beforeFirstRecord(userId, e, events.length - i)
              : sql`clock_timestamp()`,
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

    async findWatchedDetails(userId, episodeIds, movieTitleIds) {
      const out = new Map<string, WatchedItem>();
      const manual = new Set<WatchedItem>();
      const item = (ref: string): WatchedItem => {
        let it = out.get(ref);
        if (!it) {
          it = {
            dateMissing: true,
            undatedEventId: null,
            records: [],
            externalRefs: [],
            hasRating: false,
            batchId: null,
          };
          out.set(ref, it);
        }
        return it;
      };
      // Histórico: o item sem nenhuma data guarda o registro mais recente sem
      // data (é ele que ganha a do arquivo). Uma consulta de cada vez (#527).
      const events =
        episodeIds.length + movieTitleIds.length === 0
          ? []
          : await tx
              .select({
                id: watchEvents.id,
                titleId: watchEvents.titleId,
                episodeId: watchEvents.episodeId,
                watchedAt: watchEvents.watchedAt,
                precision: watchEvents.watchedAtPrecision,
                externalRef: watchEvents.externalRef,
                importBatchId: watchEvents.importBatchId,
              })
              .from(watchEvents)
              .where(
                and(
                  eq(watchEvents.userId, userId),
                  or(
                    episodeIds.length > 0
                      ? inArray(watchEvents.episodeId, [...episodeIds])
                      : undefined,
                    movieTitleIds.length > 0
                      ? and(
                          isNull(watchEvents.episodeId),
                          inArray(watchEvents.titleId, [...movieTitleIds]),
                        )
                      : undefined,
                  ),
                ),
              )
              .orderBy(desc(watchEvents.createdAt), desc(watchEvents.id));
      for (const e of events) {
        const it = item(
          e.episodeId ? episodeRef(e.episodeId) : movieRef(e.titleId),
        );
        it.records.push({
          watchedAt: e.watchedAt,
          precision: e.precision as WatchedAtPrecision,
        });
        if (e.externalRef) it.externalRefs.push(e.externalRef);
        if (e.watchedAt !== null) it.dateMissing = false;
        else it.undatedEventId ??= e.id;
        // Só é "do lote" se todos os registros vieram de importação.
        if (e.importBatchId === null) manual.add(it);
        else if (!manual.has(it)) it.batchId ??= e.importBatchId;
      }
      // Visto só no progresso, sem registro no histórico, também é item visto.
      if (episodeIds.length > 0) {
        const progress = await tx
          .select({ episodeId: userEpisodeProgress.episodeId })
          .from(userEpisodeProgress)
          .where(
            and(
              eq(userEpisodeProgress.userId, userId),
              inArray(userEpisodeProgress.episodeId, [...episodeIds]),
            ),
          );
        for (const p of progress) item(episodeRef(p.episodeId));
      }
      const rated =
        episodeIds.length + movieTitleIds.length === 0
          ? []
          : await tx
              .select({
                titleId: ratings.titleId,
                episodeId: ratings.episodeId,
              })
              .from(ratings)
              .where(
                and(
                  eq(ratings.userId, userId),
                  or(
                    episodeIds.length > 0
                      ? inArray(ratings.episodeId, [...episodeIds])
                      : undefined,
                    movieTitleIds.length > 0
                      ? and(
                          isNull(ratings.episodeId),
                          inArray(ratings.titleId, [...movieTitleIds]),
                        )
                      : undefined,
                  ),
                ),
              );
      for (const r of rated) {
        item(
          r.episodeId ? episodeRef(r.episodeId) : movieRef(r.titleId),
        ).hasRating = true;
      }
      for (const it of manual) it.batchId = null;
      return out;
    },

    async fillEventDate(userId, eventId, watchedAt, precision) {
      const rows = await tx
        .update(watchEvents)
        .set({ watchedAt, watchedAtPrecision: precision })
        .where(
          and(
            eq(watchEvents.id, eventId),
            eq(watchEvents.userId, userId),
            isNull(watchEvents.watchedAt),
          ),
        )
        .returning({ id: watchEvents.id });
      return rows.length > 0;
    },

    async advanceProgressDate(userId, episodeId, watchedAt) {
      const mine = and(
        eq(userEpisodeProgress.userId, userId),
        eq(userEpisodeProgress.episodeId, episodeId),
      );
      const [row] = await tx
        .select({ watchedAt: userEpisodeProgress.watchedAt })
        .from(userEpisodeProgress)
        .where(mine)
        .for("update");
      if (!row || (row.watchedAt && row.watchedAt >= watchedAt)) return null;
      await tx.update(userEpisodeProgress).set({ watchedAt }).where(mine);
      return { previous: row.watchedAt };
    },

    async recordChanges(userId, batchId, rows) {
      if (rows.length === 0) return;
      await tx.insert(importChanges).values(
        rows.map((r) => ({
          userId,
          batchId,
          field: r.field,
          titleId: r.titleId,
          episodeId: r.episodeId,
          eventId: r.eventId ?? null,
          prevValue: r.prevValue,
          newValue: r.newValue,
        })),
      );
    },

    async insertPending(userId, batchId, rows) {
      if (rows.length === 0) return;
      const table = await unmatchedTable(tx);
      await tx.insert(table).values(
        rows.map((r) => ({
          ...(table === importUnmatched ? { seriesTvdb: r.seriesTvdb } : {}),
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
          extraWatches: r.extraWatches,
          watched: r.watched,
          watchlist: r.watchlist,
          seriesState: r.seriesState,
          candidates: r.candidates,
          preselected: r.preselected,
        })),
      );
    },

    async listPending(userId, batchId, resolution) {
      const table = await unmatchedTable(tx);
      const rows = await tx
        .select()
        .from(table)
        .where(
          and(
            eq(table.userId, userId),
            eq(table.batchId, batchId),
            eq(table.resolution, resolution),
          ),
        )
        .orderBy(table.createdAt, table.id);
      return rows.map(toPending);
    },

    async findPending(userId, id) {
      const table = await unmatchedTable(tx);
      const [row] = await tx
        .select()
        .from(table)
        .where(and(eq(table.id, id), eq(table.userId, userId)))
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

    async purgeUndoData(userId, createdBefore) {
      await tx.delete(importChanges).where(
        and(
          eq(importChanges.userId, userId),
          inArray(
            importChanges.batchId,
            tx
              .select({ id: importBatches.id })
              .from(importBatches)
              .where(
                and(
                  eq(importBatches.userId, userId),
                  lt(importBatches.createdAt, createdBefore),
                ),
              ),
          ),
        ),
      );
    },

    async undoBatch(userId, batchId) {
      // 0. O que o lote mudou em itens que já existiam (#584): só volta o que
      //    ainda está como o lote deixou; se a pessoa mexeu depois, a escolha
      //    dela vale.
      const changes = await tx
        .select()
        .from(importChanges)
        .where(
          and(
            eq(importChanges.userId, userId),
            eq(importChanges.batchId, batchId),
          ),
        )
        // O mais novo primeiro: mudanças seguidas no mesmo item voltam em cadeia.
        .orderBy(desc(importChanges.createdAt));
      let reverted = 0;
      for (const ch of changes) {
        if (ch.field === "status" && ch.prevValue && ch.newValue) {
          const r = await tx
            .update(userTitles)
            .set({ status: ch.prevValue })
            .where(
              and(
                eq(userTitles.userId, userId),
                eq(userTitles.titleId, ch.titleId),
                eq(userTitles.status, ch.newValue),
              ),
            )
            .returning({ id: userTitles.titleId });
          reverted += r.length;
        } else if (
          ch.field === "progress_watched_at" &&
          ch.episodeId &&
          ch.newValue
        ) {
          const r = await tx
            .update(userEpisodeProgress)
            .set({ watchedAt: ch.prevValue ? new Date(ch.prevValue) : null })
            .where(
              and(
                eq(userEpisodeProgress.userId, userId),
                eq(userEpisodeProgress.episodeId, ch.episodeId),
                eq(userEpisodeProgress.watchedAt, new Date(ch.newValue)),
              ),
            )
            .returning({ id: userEpisodeProgress.episodeId });
          reverted += r.length;
        } else if (
          ch.field === "event_watched_at" &&
          ch.eventId &&
          ch.newValue
        ) {
          const [at, precision] = ch.newValue.split("|");
          const r = await tx
            .update(watchEvents)
            .set({ watchedAt: null, watchedAtPrecision: "unknown" })
            .where(
              and(
                eq(watchEvents.id, ch.eventId),
                eq(watchEvents.userId, userId),
                eq(watchEvents.watchedAt, new Date(at)),
                eq(watchEvents.watchedAtPrecision, precision),
              ),
            )
            .returning({ id: watchEvents.id });
          reverted += r.length;
        } else if (ch.field === "rating" && ch.newValue) {
          const r = await tx
            .delete(ratings)
            .where(
              and(
                eq(ratings.userId, userId),
                eq(ratings.titleId, ch.titleId),
                ch.episodeId
                  ? eq(ratings.episodeId, ch.episodeId)
                  : isNull(ratings.episodeId),
                eq(ratings.halfStars, Number(ch.newValue)),
              ),
            )
            .returning({ id: ratings.id });
          reverted += r.length;
        }
      }
      await tx
        .delete(importChanges)
        .where(
          and(
            eq(importChanges.userId, userId),
            eq(importChanges.batchId, batchId),
          ),
        );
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
      // Episódio que o lote marcou e que ainda tem registro de fora dele (uma
      // repetição importada depois, ou "Ver de novo") continua visto: a linha
      // passa a quem sobrou e a data volta a ser a do histórico.
      const left = sql`from ${watchEvents} w
        where w.user_id = p.user_id and w.episode_id = p.episode_id`;
      await tx.execute(sql`
        update ${userEpisodeProgress} p set
          import_batch_id = (
            select case when bool_and(w.import_batch_id is not null)
              then (array_agg(w.import_batch_id order by w.created_at))[1] end
            ${left}
          ),
          watched_at = (
            select max(w.watched_at) ${left}
              and w.watched_at_precision in ('exact', 'day')
          )
        where p.user_id = ${userId}
          and p.import_batch_id = ${batchId}
          and exists (select 1 ${left})
      `);
      const progress = await tx
        .delete(userEpisodeProgress)
        .where(
          and(
            eq(userEpisodeProgress.userId, userId),
            eq(userEpisodeProgress.importBatchId, batchId),
          ),
        )
        .returning({ id: userEpisodeProgress.episodeId });

      // Data do progresso que ficou sem registro no histórico (duas importações
      // desfeitas fora de ordem) volta à última data que sobrou.
      const episodeIds = [
        ...new Set(events.flatMap((e) => (e.episodeId ? [e.episodeId] : []))),
      ];
      if (episodeIds.length > 0) {
        await tx.execute(sql`
          update ${userEpisodeProgress} p set watched_at = (
            select max(w.watched_at) from ${watchEvents} w
            where w.user_id = p.user_id and w.episode_id = p.episode_id
              and w.watched_at_precision in ('exact', 'day')
          )
          where p.user_id = ${userId}
            and ${inArray(sql`p.episode_id`, episodeIds)}
            and p.watched_at is not null
            and not exists (
              select 1 from ${watchEvents} w
              where w.user_id = p.user_id and w.episode_id = p.episode_id
                and w.watched_at = p.watched_at
            )
        `);
      }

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
        const events = await tx
          .select({ batchId: watchEvents.importBatchId })
          .from(watchEvents)
          .where(
            and(
              eq(watchEvents.userId, userId),
              eq(watchEvents.titleId, titleId),
            ),
          )
          .orderBy(watchEvents.createdAt);
        if (ep || events.length > 0) {
          // Ainda tem histórico de fora do lote: o título fica. Se veio todo
          // de outras importações, passa a uma delas, para sair se ela também
          // for desfeita; senão, fica sem a marca.
          const heir = events.every((e) => e.batchId !== null)
            ? (events[0]?.batchId ?? null)
            : null;
          await tx
            .update(userTitles)
            .set({ importBatchId: heir })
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
      return events.length + progress.length + removedTitles + reverted;
    },
  };
}
