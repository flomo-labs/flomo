import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  pgPolicy,
  pgTable,
  primaryKey,
  smallint,
  text,
  uniqueIndex,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { authenticatedRole } from "drizzle-orm/supabase";
import { IMPORT_EXTERNAL_REF_MAX } from "@/domain/import/values";
import {
  LIBRARY_STATUSES,
  WATCH_EVENT_SOURCES,
  WATCHED_AT_PRECISIONS,
} from "@/domain/library/values";
import { episodes, titles } from "./catalog";
import { inList } from "./in-list";
import { importBatches } from "./import";
import { profiles } from "./profiles";
import { currentUserId, ownRowsOnly } from "./rls";

// Biblioteca (Fase 1.3, Plano v2 seção 7.1): estado atual separado do
// histórico. `user_titles` e `user_episode_progress` dizem como as coisas
// estão agora; `watch_events` guarda o que aconteceu e é a fonte da verdade.
//
// Dados do usuário morrem em cascata com o perfil (ADR-003, seção 9). O
// catálogo nunca é apagado (episódios que somem do provedor ficam); as
// referências a ele usam `restrict` para o banco recusar, em vez de levar
// junto o histórico de alguém. Por isso essas FKs não têm índice próprio:
// só serviriam a um delete no catálogo que não acontece, e custariam em toda
// gravação.
//
// RLS: cada usuário só lê e escreve as próprias linhas. Ninguém vê a
// biblioteca de outro por enquanto (perfil público com biblioteca: Fase 2.1).

export const userTitles = pgTable(
  "user_titles",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    titleId: uuid("title_id")
      .notNull()
      .references(() => titles.id, { onDelete: "restrict" }),
    status: text("status").notNull(),
    // Escondido da lista da biblioteca, sem perder a situação nem o que foi
    // marcado. Só a tela da biblioteca lê.
    hidden: boolean("hidden").notNull().default(false),
    // Lote de importação que criou a linha (#221); nulo se não veio de
    // importação. `set null` para apagar o lote não levar a biblioteca junto.
    importBatchId: uuid("import_batch_id").references(() => importBatches.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    // Mantido pelo trigger app.set_updated_at.
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.titleId] }),
    check("user_titles_status", inList(t.status, LIBRARY_STATUSES)),
    index("user_titles_user_status_updated_idx").on(
      t.userId,
      t.status,
      // `nullsFirst` = o `order by ... desc` comum; o padrão do Drizzle
      // (`nulls last`) impediria o índice de entregar a ordem pronta.
      t.updatedAt.desc().nullsFirst(),
    ),
    index("user_titles_import_batch_idx")
      .on(t.importBatchId)
      .where(sql`${t.importBatchId} is not null`),
    ownRowsOnly("user_titles", t.userId),
  ],
);

// A linha existir = episódio visto. `title_id` repete o título do episódio
// para o progresso por série e o próximo episódio não juntarem três tabelas;
// um trigger (migration 0005) o preenche a partir do episódio, então ele
// nunca contradiz o catálogo.
export const userEpisodeProgress = pgTable(
  "user_episode_progress",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    episodeId: uuid("episode_id")
      .notNull()
      .references(() => episodes.id, { onDelete: "restrict" }),
    titleId: uuid("title_id")
      .notNull()
      .references(() => titles.id, { onDelete: "restrict" }),
    // Data mais recente do histórico com dia conhecido (precisão `exact` ou
    // `day`); nulo se não houver. Datas por mês ou ano ficam só no histórico.
    watchedAt: timestamp("watched_at", { withTimezone: true }),
    // Lote de importação que criou a linha (#221); nulo se não veio de
    // importação. `set null` para apagar o lote não levar a biblioteca junto.
    importBatchId: uuid("import_batch_id").references(() => importBatches.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.episodeId] }),
    index("user_episode_progress_user_title_idx").on(t.userId, t.titleId),
    index("user_episode_progress_import_batch_idx")
      .on(t.importBatchId)
      .where(sql`${t.importBatchId} is not null`),
    ownRowsOnly("user_episode_progress", t.userId),
  ],
);

// Histórico de visualizações. `episode_id` nulo = filme. Vários registros do
// mesmo item são permitidos (rever); a idempotência de "marcar visto" fica no
// estado atual. Que série exige episódio e filme não tem é garantido no caso
// de uso (o CHECK não enxerga `titles`); com episódio, o trigger da 0005
// acerta `title_id`.
export const watchEvents = pgTable(
  "watch_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    titleId: uuid("title_id")
      .notNull()
      .references(() => titles.id, { onDelete: "restrict" }),
    episodeId: uuid("episode_id").references(() => episodes.id, {
      onDelete: "restrict",
    }),
    // Datas aproximadas (`day`, `month`, `year`) são gravadas como o primeiro
    // dia do período às 12:00 UTC: o meio-dia cai no mesmo dia em qualquer
    // fuso do Brasil, então mostrar no fuso do usuário não muda o dia, o mês
    // nem o ano.
    watchedAt: timestamp("watched_at", { withTimezone: true }),
    watchedAtPrecision: text("watched_at_precision").notNull(),
    source: text("source").notNull(),
    // Lote de importação que criou a linha (#221); nulo se não veio de
    // importação. `set null` para apagar o lote não levar a biblioteca junto.
    importBatchId: uuid("import_batch_id").references(() => importBatches.id, {
      onDelete: "set null",
    }),
    // Chave de origem do item importado (ex.: `tvtime:ep:123`), única por
    // usuário: reimportar o mesmo item, do mesmo arquivo ou de outro formato
    // com o mesmo id, não duplica. Nula fora de importação.
    externalRef: text("external_ref"),
    // Check-in (Plano v2, decisão 21): nota do episódio ou filme, 1 a 10
    // (7 = 3,5★). Emoção e personagem favorito entram com as tabelas deles.
    ratingHalfStars: smallint("rating_half_stars"),
    // Quando o registro foi feito; é a ordem da lista do que está sem data.
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check(
      "watch_events_precision",
      inList(t.watchedAtPrecision, WATCHED_AT_PRECISIONS),
    ),
    // Sem data se e só se a precisão é `unknown`.
    check(
      "watch_events_precision_matches_date",
      sql`(${t.watchedAt} is null) = (${t.watchedAtPrecision} = 'unknown')`,
    ),
    check("watch_events_source", inList(t.source, WATCH_EVENT_SOURCES)),
    check(
      "watch_events_external_ref",
      sql`${t.externalRef} is null or char_length(${t.externalRef}) between 1 and ${sql.raw(String(IMPORT_EXTERNAL_REF_MAX))}`,
    ),
    uniqueIndex("watch_events_user_external_ref_uniq")
      .on(t.userId, t.externalRef)
      .where(sql`${t.externalRef} is not null`),
    // Desfazer um lote acha o que ele criou.
    index("watch_events_import_batch_idx")
      .on(t.importBatchId)
      .where(sql`${t.importBatchId} is not null`),
    check(
      "watch_events_rating",
      sql`${t.ratingHalfStars} is null or ${t.ratingHalfStars} between 1 and 10`,
    ),
    // Histórico do usuário, mais recente primeiro; sem data vai para o fim.
    index("watch_events_user_watched_at_idx").on(
      t.userId,
      t.watchedAt.desc().nullsLast(),
      t.id.desc().nullsFirst(),
    ),
    // Atividade dos amigos (#720): só os registros marcados na hora, por
    // pessoa e do mais recente para o mais antigo.
    index("watch_events_user_live_idx")
      .on(t.userId, t.watchedAt.desc())
      .where(sql`${t.source} = 'live'`),
    index("watch_events_user_episode_idx").on(t.userId, t.episodeId),
    index("watch_events_user_title_idx").on(t.userId, t.titleId),
    ownRowsOnly("watch_events", t.userId),
  ],
);

// Rodadas de reassistir uma série (#91). A primeira vez não tem linha; cada
// linha é uma nova rodada, da 2ª em diante. O progresso da rodada sai dos
// registros de `watch_events` criados depois do início dela e antes do início
// da seguinte, então a rodada não muda o que já foi marcado. Sem update: a
// rodada é criada uma vez e só pode ser apagada.
export const seriesRounds = pgTable(
  "series_rounds",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    titleId: uuid("title_id")
      .notNull()
      .references(() => titles.id, { onDelete: "restrict" }),
    number: smallint("number").notNull(),
    startedAt: timestamp("started_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.titleId, t.number] }),
    check("series_rounds_number", sql`${t.number} >= 2`),
    pgPolicy("series_rounds_select_own", {
      for: "select",
      to: authenticatedRole,
      using: sql`${t.userId} = ${currentUserId}`,
    }),
    pgPolicy("series_rounds_insert_own", {
      for: "insert",
      to: authenticatedRole,
      withCheck: sql`${t.userId} = ${currentUserId}`,
    }),
    pgPolicy("series_rounds_delete_own", {
      for: "delete",
      to: authenticatedRole,
      using: sql`${t.userId} = ${currentUserId}`,
    }),
  ],
);
