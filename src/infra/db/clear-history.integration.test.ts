import { sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import type { Tx } from "./client";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";
import { createHistoryRepository } from "./history-repository";
import {
  accountPrivacy,
  blocks,
  characterVotes,
  commentLikes,
  comments,
  episodes,
  follows,
  importBatches,
  importChanges,
  importJobChunks,
  importJobs,
  importMetrics,
  importUnmatched,
  itemReactions,
  notifications,
  ratingComparisons,
  ratings,
  recentSearches,
  seasons,
  seriesRounds,
  titles,
  userEpisodeProgress,
  userTitles,
  watchEvents,
} from "./schema";

// "Apagar meu histórico" (#877): `app.clear_my_history()` apaga só o histórico
// de quem chama e deixa o resto da conta.
afterAll(closeTestDb);

// Tabelas ligadas ao usuário que a função apaga. Toda tabela nova ligada ao
// usuário (FK para auth.users ou profiles) precisa entrar numa das duas
// listas: o teste falha até a decisão ser tomada (apagar ou manter). A
// guarda só enxerga tabelas com chave estrangeira para o usuário; uma tabela
// só com coluna `user_id` sem chave fica fora e precisa ser lembrada à mão.
const CLEARED = new Set([
  "user_titles",
  "user_episode_progress",
  "watch_events",
  "ratings",
  "rating_comparisons",
  "item_reactions",
  "character_votes",
  "import_batches",
  "import_jobs",
  "import_job_chunks",
  "import_changes",
  "import_unmatched",
  "import_metrics",
  "rewatch_teams",
  "series_rounds",
]);

async function userTables(tx: Tx) {
  const rows = await tx.execute<{ table: string }>(sql`
    select distinct cl.relname as table
    from pg_constraint c
    join pg_class cl on cl.oid = c.conrelid
    join pg_namespace n on n.oid = cl.relnamespace
    where c.contype = 'f'
      and c.confrelid in ('auth.users'::regclass, 'public.profiles'::regclass)
      and n.nspname = 'public'
  `);
  return rows.map((r) => r.table);
}

// Tabelas que a conta mantém ao apagar o histórico (decisão da #877).
const KEPT = new Set([
  "action_attempts",
  "account_privacy",
  "app_version_seen",
  "blocks",
  "comment_attempts",
  "comment_likes",
  "comments",
  "discover_preferences",
  "early_access_attempts",
  "early_access_members",
  "early_access_redemptions",
  "early_access_requests",
  "feature_feedback",
  "feature_usage_events",
  "email_notice_sends",
  "email_preferences",
  "extension_tokens",
  "feature_idea_votes",
  "feature_ideas",
  "follow_attempts",
  "follows",
  "idea_attempts",
  "moderation_notice_views",
  "mutes",
  "notification_email_sends",
  "notification_preferences",
  "notifications",
  "profile_content_removals",
  "profiles",
  "recent_searches",
  "report_attempts",
  "user_roles",
]);

async function count(tx: Tx, table: string, column: string, userId: string) {
  const [row] = await tx.execute<{ n: number }>(sql`
    select count(*)::int as n from ${sql.identifier("public")}.${sql.identifier(table)}
    where ${sql.identifier(column)} = ${userId}
  `);
  return row.n;
}

async function seedHistory(
  tx: Tx,
  userId: string,
  friend: string,
  blockedUser: string,
) {
  const [movie] = await tx
    .insert(titles)
    .values({ mediaType: "movie", originalTitle: "Filme de teste" })
    .returning({ id: titles.id });
  const [series] = await tx
    .insert(titles)
    .values({ mediaType: "tv", originalTitle: "Série de teste" })
    .returning({ id: titles.id });
  const [season] = await tx
    .insert(seasons)
    .values({ titleId: series.id, seasonNumber: 1 })
    .returning({ id: seasons.id });
  const [episode] = await tx
    .insert(episodes)
    .values({ seasonId: season.id, episodeNumber: 1 })
    .returning({ id: episodes.id });

  await asUser(tx, userId, async (utx) => {
    const [batch] = await utx
      .insert(importBatches)
      .values({ userId, source: "tvtime", fileFormat: "tvtime_gdpr" })
      .returning({ id: importBatches.id });
    await utx.insert(userTitles).values([
      {
        userId,
        titleId: series.id,
        status: "watching",
        importBatchId: batch.id,
      },
      { userId, titleId: movie.id, status: "watched" },
    ]);
    await utx.insert(userEpisodeProgress).values({
      userId,
      episodeId: episode.id,
      titleId: series.id,
      watchedAt: new Date(),
      importBatchId: batch.id,
    });
    await utx.insert(watchEvents).values({
      userId,
      titleId: movie.id,
      watchedAt: new Date(),
      watchedAtPrecision: "exact",
      source: "live",
    });
    await utx
      .insert(ratings)
      .values({ userId, titleId: movie.id, halfStars: 7 });
    await utx.insert(ratingComparisons).values({
      userId,
      sessionId: crypto.randomUUID(),
      titleId: movie.id,
      otherTitleId: series.id,
      otherHalfStars: 7,
      answer: "same",
    });
    await utx.insert(itemReactions).values({
      userId,
      titleId: series.id,
      episodeId: episode.id,
      reaction: "tenso",
    });
    await utx
      .insert(seriesRounds)
      .values({ userId, titleId: series.id, number: 2 });
    await utx.insert(characterVotes).values({
      userId,
      titleId: series.id,
      episodeId: episode.id,
      personId: "100",
      personName: "Ana Lima",
      character: "Clara",
    });
    await utx
      .insert(importJobs)
      .values({ batchId: batch.id, userId, totalItems: 1 });
    await utx
      .insert(importJobChunks)
      .values({ batchId: batch.id, userId, position: 0, entries: [] });
    await utx.insert(importUnmatched).values({
      userId,
      batchId: batch.id,
      kind: "movie",
      rawTitle: "Filme sem par",
      reason: "no_match",
    });
    await utx.insert(importChanges).values({
      userId,
      batchId: batch.id,
      field: "rating",
      titleId: movie.id,
      newValue: "7",
    });
    await utx
      .insert(importMetrics)
      .values({ userId, action: "match", items: 1, cpuMs: 1, wallMs: 1 });
    await utx.execute(sql`select app.record_rewatch_team(2026, 'bis')`);

    // O que fica.
    await utx
      .insert(accountPrivacy)
      .values({ userId, birthDate: "1990-01-01", shareLikes: false });
    const [comment] = await utx
      .insert(comments)
      .values({ userId, titleId: movie.id, body: "Comentário de teste" })
      .returning({ id: comments.id });
    await utx.insert(commentLikes).values({ commentId: comment.id, userId });
    await utx
      .insert(recentSearches)
      .values({ userId, kind: "person", profileId: friend });
    await utx
      .insert(follows)
      .values({ followerId: userId, followeeId: friend });
    await utx
      .insert(blocks)
      .values({ blockerId: userId, blockedId: blockedUser });
  });
  await tx.insert(notifications).values({ userId, type: "moderation_notice" });
}

const HISTORY_TABLES = [...CLEARED];
const KEPT_COLUMNS: [string, string][] = [
  ["account_privacy", "user_id"],
  ["comments", "user_id"],
  ["comment_likes", "user_id"],
  ["recent_searches", "user_id"],
  ["follows", "follower_id"],
  ["blocks", "blocker_id"],
  ["notifications", "user_id"],
];

describe("apagar meu histórico", () => {
  it("toda tabela ligada ao usuário está decidida (apaga ou mantém)", () =>
    inRollback(async (tx) => {
      const undecided = (await userTables(tx)).filter(
        (t) => !CLEARED.has(t) && !KEPT.has(t),
      );
      expect(undecided).toEqual([]);
    }));

  it(
    "apaga só o histórico de quem chama e devolve as contagens",
    () =>
      inRollback(async (tx) => {
        const me = await createUser(tx);
        const other = await createUser(tx);
        const friend = await createUser(tx);
        const nuisance = await createUser(tx);
        await seedHistory(tx, me, friend, nuisance);
        await seedHistory(tx, other, friend, nuisance);

        for (const t of HISTORY_TABLES) {
          expect(await count(tx, t, "user_id", me), t).toBeGreaterThan(0);
        }

        const cleared = await asUser(tx, me, (utx) =>
          createHistoryRepository(utx).clearAll(),
        );
        expect(cleared).toEqual({
          titles: 2,
          watched: 2,
          ratings: 1,
          reactions: 1,
          characterVotes: 1,
          imports: 1,
        });

        for (const t of HISTORY_TABLES) {
          expect(await count(tx, t, "user_id", me), t).toBe(0);
          expect(await count(tx, t, "user_id", other), t).toBeGreaterThan(0);
        }
        for (const [t, col] of KEPT_COLUMNS) {
          expect(await count(tx, t, col, me), `mantém ${t}`).toBeGreaterThan(0);
        }
      }),
    30_000,
  );

  it("sem nada para apagar devolve zeros e repetir não falha", () =>
    inRollback(async (tx) => {
      const me = await createUser(tx);
      const repeat = () =>
        asUser(tx, me, (utx) => createHistoryRepository(utx).clearAll());
      const zeros = {
        titles: 0,
        watched: 0,
        ratings: 0,
        reactions: 0,
        characterVotes: 0,
        imports: 0,
      };
      expect(await repeat()).toEqual(zeros);
      expect(await repeat()).toEqual(zeros);
    }));

  it("sem sessão a função recusa e anônimo não tem acesso", () =>
    inRollback(async (tx) => {
      await tx.execute(sql`savepoint s1`);
      await expect(
        tx.execute(sql`select * from app.clear_my_history()`),
      ).rejects.toThrow();
      await tx.execute(sql`rollback to savepoint s1`);
      const [row] = await tx.execute<{ ok: boolean }>(
        sql`select has_function_privilege('anon', 'app.clear_my_history()', 'execute') as ok`,
      );
      expect(row.ok).toBe(false);
    }));
});
