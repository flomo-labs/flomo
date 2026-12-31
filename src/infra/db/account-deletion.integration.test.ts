import { randomUUID } from "node:crypto";
import { randomBytes } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import type { Tx } from "./client";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";
import {
  accountPrivacy,
  appVersionSeen,
  blocks,
  mutes,
  actionAttempts,
  commentAttempts,
  characterVotes,
  commentLikes,
  comments,
  discoverPreferences,
  earlyAccessAttempts,
  earlyAccessCodes,
  earlyAccessFeatures,
  earlyAccessMembers,
  earlyAccessRedemptions,
  earlyAccessRequests,
  episodes,
  follows,
  itemReactions,
  ratingComparisons,
  ratings,
  reportAttempts,
  profileContentRemovals,
  recentSearches,
  extensionTokens,
  rewatchTeams,
  seasons,
  seriesRounds,
  titles,
  userEpisodeProgress,
  userRoles,
  userTitles,
  importBatches,
  importChanges,
  importJobChunks,
  importJobs,
  importMetrics,
  importUnmatched,
  watchEvents,
  notifications,
  notificationPreferences,
  featureFeedback,
  featureIdeas,
  featureIdeaVotes,
  featureUsageEvents,
  ideaAttempts,
  emailNoticeSends,
  notificationEmailSends,
  emailPreferences,
} from "./schema";

// Exclusão de conta (ADR-003, seção 9): apagar o usuário em auth.users, como
// faz o Supabase Auth, não deixa nenhuma linha dele no banco. As tabelas vêm
// das chaves estrangeiras, então uma tabela nova ligada ao usuário entra no
// teste sozinha, e ele falha até ela ganhar uma linha em `seedEverything`.
afterAll(closeTestDb);

type UserColumn = {
  schema: string;
  table: string;
  column: string;
  onDelete: string;
};

// Colunas das nossas tabelas que apontam para o usuário (auth.users ou
// profiles). Fora disso, só os registros de retenção legal, que guardam o id
// sem FK (ADR-003, seção 9) e ainda não existem.
async function userColumns(tx: Tx) {
  return tx.execute<UserColumn>(sql`
    select n.nspname as schema, cl.relname as table, a.attname as column,
           c.confdeltype as "onDelete"
    from pg_constraint c
    join pg_class cl on cl.oid = c.conrelid
    join pg_namespace n on n.oid = cl.relnamespace
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f'
      and c.confrelid in ('auth.users'::regclass, 'public.profiles'::regclass)
      and n.nspname in ('public', 'app')
    order by 1, 2, 3
  `);
}

async function countRows(tx: Tx, col: UserColumn, userId: string) {
  const [row] = await tx.execute<{ n: number }>(sql`
    select count(*)::int as n
    from ${sql.identifier(col.schema)}.${sql.identifier(col.table)}
    where ${sql.identifier(col.column)} = ${userId}
  `);
  return row.n;
}

// Uma linha do usuário em cada tabela dele, gravada como ele próprio.
async function seedEverything(tx: Tx, userId: string) {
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
    await utx
      .insert(userTitles)
      .values({ userId, titleId: series.id, status: "watching" });
    await utx.insert(userEpisodeProgress).values({
      userId,
      episodeId: episode.id,
      titleId: series.id,
      watchedAt: new Date(),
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
    await utx
      .insert(seriesRounds)
      .values({ userId, titleId: series.id, number: 2 });
    await utx
      .insert(accountPrivacy)
      .values({ userId, birthDate: "1990-01-01", shareLikes: false });
    await utx.insert(itemReactions).values({
      userId,
      titleId: series.id,
      episodeId: episode.id,
      reaction: "tenso",
    });
    await utx.insert(characterVotes).values({
      userId,
      titleId: series.id,
      episodeId: episode.id,
      personId: "100",
      personName: "Ana Lima",
      character: "Clara",
    });
    const [comment] = await utx
      .insert(comments)
      .values({ userId, titleId: movie.id, body: "Comentário de teste" })
      .returning({ id: comments.id });
    // Curtida no próprio comentário (permitida): cobre a coluna `user_id` de
    // `comment_likes`.
    await utx.insert(commentLikes).values({ commentId: comment.id, userId });
    await utx
      .insert(discoverPreferences)
      .values({ userId, hiddenIds: ["now_playing"] });
    await utx.insert(appVersionSeen).values({ userId, version: "0.12.4" });
    await utx.insert(earlyAccessRequests).values({ userId });
    const [batch] = await utx
      .insert(importBatches)
      .values({ userId, source: "tvtime", fileFormat: "tvtime_gdpr" })
      .returning({ id: importBatches.id });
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
      .values({ userId, action: "match", items: 100, cpuMs: 50, wallMs: 400 });
  });

  // Acesso antecipado: papel, programa e resgate de código só são gravados
  // por quem administra ou pelo sistema, então entram direto na transação.
  await tx.insert(userRoles).values({ userId, role: "admin" });
  await tx.insert(earlyAccessAttempts).values({ userId });
  // Tentativas de denúncia (#795); as denúncias em si não têm FK (retenção).
  await tx.insert(reportAttempts).values({ userId });
  // Tentativas de publicação de comentário (#820).
  await tx.insert(commentAttempts).values({ userId });
  // Usos contados pelo limite por ação (#751).
  await tx.insert(actionAttempts).values({ userId, action: "teste" });
  // Valor tirado pela moderação (#817): dado pessoal, sai com a conta.
  await tx.insert(profileContentRemovals).values({
    actionId: randomUUID(),
    userId,
    field: "bio",
    previousValue: "texto",
  });
  // Notificações (#823): a pessoa como dona (inserção direta, sem passar pela
  // função de criação). O caso dela como quem agiu fica no teste, que precisa
  // de uma segunda pessoa.
  await tx.insert(notifications).values({ userId, type: "moderation_notice" });
  // Ideias (#265): a ideia da pessoa fica sem autor (a exceção abaixo), o voto e
  // a tentativa saem em cascata.
  const [idea] = await tx
    .insert(featureIdeas)
    .values({
      authorId: userId,
      title: "Ideia de teste",
      titleKey: "ideia de teste",
      status: "open",
    })
    .returning({ id: featureIdeas.id });
  await tx.insert(featureIdeaVotes).values({ ideaId: idea.id, userId });
  await tx.insert(ideaAttempts).values({ userId, kind: "vote" });
  // E-mails do app (#783): reserva do aviso e escolha de não receber.
  await tx.insert(emailNoticeSends).values({ noticeId: "aviso-teste", userId });
  await tx.insert(emailPreferences).values({ userId, announcements: false });
  await tx
    .insert(notificationEmailSends)
    .values({ userId, type: "follow_request", sourceId: randomUUID() });
  // Preferências de notificação (#825).
  await tx
    .insert(notificationPreferences)
    .values({ userId, type: "comment_like", enabled: false });
  await tx.insert(earlyAccessMembers).values({ userId, source: "manual" });
  const [code] = await tx
    .insert(earlyAccessCodes)
    .values({ codeHash: randomBytes(32).toString("hex"), maxUses: 5 })
    .returning({ id: earlyAccessCodes.id });
  await tx.insert(earlyAccessRedemptions).values({ codeId: code.id, userId });

  // Feedback e sinais de uso (#645), gravados pela própria pessoa.
  await tx
    .insert(earlyAccessFeatures)
    .values({ key: "exclusao-teste", name: "Teste", state: "all" })
    .onConflictDoNothing();
  await asUser(tx, userId, async (utx) => {
    await utx.insert(featureFeedback).values({
      userId,
      featureKey: "exclusao-teste",
      kind: "card",
      rating: 4,
      comment: "Texto de teste",
    });
    await utx.insert(featureUsageEvents).values({
      userId,
      featureKey: "exclusao-teste",
      event: "activated",
    });
  });
}

// Os dois se seguem: cobre as duas colunas de `follows` (seguidor e seguido).
// O `other` também precisa de um vínculo que sobreviva à exclusão do `owner`.
async function followEachOther(tx: Tx, a: string, b: string) {
  await asUser(tx, a, (utx) =>
    utx.insert(follows).values({ followerId: a, followeeId: b }),
  );
  await asUser(tx, b, (utx) =>
    utx.insert(follows).values({ followerId: b, followeeId: a }),
  );
}

// Os dois se bloqueiam: cobre as duas colunas de `blocks` (quem bloqueou e quem
// foi bloqueado). Feito com uma terceira pessoa, fora dos pares que se seguem,
// porque bloquear apaga o vínculo de seguir entre os dois.
async function blockEachOther(tx: Tx, a: string, b: string) {
  await asUser(tx, a, (utx) =>
    utx.insert(blocks).values({ blockerId: a, blockedId: b }),
  );
  await asUser(tx, b, (utx) =>
    utx.insert(blocks).values({ blockerId: b, blockedId: a }),
  );
  // As duas colunas de `mutes` (#800).
  await asUser(tx, a, (utx) =>
    utx.insert(mutes).values({ muterId: a, mutedId: b }),
  );
  await asUser(tx, b, (utx) =>
    utx.insert(mutes).values({ muterId: b, mutedId: a }),
  );
}

// Cada par (a, b) é "a buscou b" no histórico de buscas recentes: cobre as duas
// colunas de `recent_searches` (quem buscou e a pessoa buscada).
async function searchedPeople(tx: Tx, pairs: [string, string][]) {
  for (const [searcher, searched] of pairs) {
    await asUser(tx, searcher, (utx) =>
      utx
        .insert(recentSearches)
        .values({ userId: searcher, kind: "person", profileId: searched }),
    );
  }
}

async function countsByTable(tx: Tx, columns: UserColumn[], userId: string) {
  const counts: Record<string, number> = {};
  for (const col of columns) {
    counts[`${col.schema}.${col.table}.${col.column}`] = await countRows(
      tx,
      col,
      userId,
    );
  }
  return counts;
}

describe("exclusão de conta", () => {
  it("toda tabela ligada ao usuário apaga em cascata", () =>
    inRollback(async (tx) => {
      const columns = await userColumns(tx);
      expect(columns.length).toBeGreaterThan(0);
      // 'c' = on delete cascade. Exceção: a ideia sugerida fica na lista da
      // comunidade sem autor ('n' = set null, #265); os votos da pessoa saem.
      const SET_NULL = new Set(["public.feature_ideas.author_id"]);
      expect(
        columns.filter(
          (col) =>
            col.onDelete !==
            (SET_NULL.has(`${col.schema}.${col.table}.${col.column}`)
              ? "n"
              : "c"),
        ),
      ).toEqual([]);
    }));

  // Monta duas contas completas por rede (cada insert é uma ida e volta ao
  // banco remoto): o limite padrão de 5 s não basta desde que o acesso
  // antecipado entrou na montagem (#450).
  it(
    "apagar o usuário não deixa nenhuma linha dele e preserva a de outro",
    () =>
      inRollback(async (tx) => {
        const owner = await createUser(tx);
        const other = await createUser(tx);
        await seedEverything(tx, owner);
        await seedEverything(tx, other);
        await tx.insert(extensionTokens).values([
          { userId: owner, name: "Notebook", tokenHash: "a".repeat(64) },
          { userId: other, name: "Notebook", tokenHash: "b".repeat(64) },
        ]);
        // Só a função grava o time do Rewatch: o cliente não acessa a tabela.
        await tx.insert(rewatchTeams).values([
          { userId: owner, year: 2026, team: "bis" },
          { userId: other, year: 2026, team: "bis" },
        ]);
        const bystander = await createUser(tx);
        await followEachOther(tx, owner, other);
        await followEachOther(tx, other, bystander);
        // Cada cascata separada: uma notificação em que a pessoa só recebe e
        // outra em que só agiu (na conta de quem fica).
        await tx
          .insert(notifications)
          .values({ userId: other, actorId: owner, type: "new_follower" });
        await tx
          .insert(notifications)
          .values({ userId: bystander, actorId: other, type: "new_follower" });
        const blocked = await createUser(tx);
        await blockEachOther(tx, owner, blocked);
        await blockEachOther(tx, other, blocked);
        // Buscas recentes: o dono busca o outro e vice-versa; o outro e uma
        // terceira pessoa também se buscam, para sobrar linha dele depois.
        await searchedPeople(tx, [
          [owner, other],
          [other, owner],
          [other, bystander],
          [bystander, other],
        ]);
        const columns = await userColumns(tx);

        // O preparo cobre todas as tabelas: sem isso, "zero depois" não prova
        // nada sobre uma tabela que nunca teve linha.
        const before = await countsByTable(tx, columns, owner);
        for (const [table, n] of Object.entries(before)) {
          expect(n, `sem linha de teste em ${table}`).toBeGreaterThan(0);
        }

        await tx.execute(sql`delete from auth.users where id = ${owner}`);

        const after = await countsByTable(tx, columns, owner);
        expect(after).toEqual(
          Object.fromEntries(Object.keys(before).map((table) => [table, 0])),
        );

        const otherRows = await countsByTable(tx, columns, other);
        for (const [table, n] of Object.entries(otherRows)) {
          expect(n, `linha de outro usuário sumiu em ${table}`).toBeGreaterThan(
            0,
          );
        }
      }),
    30_000,
  );
});
