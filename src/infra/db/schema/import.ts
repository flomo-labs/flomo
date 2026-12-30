import { sql } from "drizzle-orm";
import {
  check,
  index,
  boolean,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import {
  IMPORT_BATCH_STATUSES,
  IMPORT_CHANGE_FIELDS,
  IMPORT_FILE_FORMAT_MAX,
  IMPORT_JOB_STATUSES,
  IMPORT_RAW_TITLE_MAX,
  IMPORT_SOURCES,
  IMPORT_UNMATCHED_KINDS,
  IMPORT_UNMATCHED_REASONS,
  IMPORT_UNMATCHED_RESOLUTIONS,
} from "@/domain/import/values";
import { inList } from "./in-list";
import { titles, episodes } from "./catalog";
import { profiles } from "./profiles";
import { ownRowsOnly } from "./rls";

// Importação de histórico de outros serviços (#221, Fase 4). O arquivo bruto
// nunca é guardado: só o lote (de onde veio e quantos itens), o que não casou
// com o catálogo e, nos registros do usuário, a ligação com o lote. Os
// registros importados (`watch_events`, `user_episode_progress`, `user_titles`)
// guardam `import_batch_id`, o que permite desfazer o lote sem tocar no que
// já existia. A chave de origem por evento (`watch_events.external_ref`) é
// única por usuário, e reimportar o mesmo arquivo não duplica.
//
// Dados do usuário morrem em cascata com o perfil (ADR-003, seção 9). RLS:
// cada pessoa só vê e altera os próprios lotes e pendências.

export const importBatches = pgTable(
  "import_batches",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    source: text("source").notNull(),
    // Formato detectado no arquivo (ex.: `tvtime_gdpr`); texto livre curto.
    fileFormat: text("file_format").notNull(),
    status: text("status").notNull().default("applying"),
    importedCount: integer("imported_count").notNull().default(0),
    mergedCount: integer("merged_count").notNull().default(0),
    ignoredCount: integer("ignored_count").notNull().default(0),
    unmatchedCount: integer("unmatched_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    undoneAt: timestamp("undone_at", { withTimezone: true }),
  },
  (t) => [
    check("import_batches_source", inList(t.source, IMPORT_SOURCES)),
    check("import_batches_status", inList(t.status, IMPORT_BATCH_STATUSES)),
    check(
      "import_batches_file_format",
      sql`char_length(${t.fileFormat}) between 1 and ${sql.raw(String(IMPORT_FILE_FORMAT_MAX))}`,
    ),
    // Desfeito se e só se tem a data de quando foi desfeito.
    check(
      "import_batches_undone_at",
      sql`(${t.status} = 'undone') = (${t.undoneAt} is not null)`,
    ),
    check(
      "import_batches_counts",
      sql`${t.importedCount} >= 0 and ${t.mergedCount} >= 0 and ${t.ignoredCount} >= 0 and ${t.unmatchedCount} >= 0`,
    ),
    // Histórico de lotes da pessoa, mais recente primeiro.
    index("import_batches_user_created_idx").on(t.userId, t.createdAt.desc()),
    ownRowsOnly("import_batches", t.userId),
  ],
);

export const importUnmatched = pgTable(
  "import_unmatched",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    batchId: uuid("batch_id")
      .notNull()
      .references(() => importBatches.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    // Texto como veio no arquivo, só o necessário para a pessoa reconhecer.
    rawTitle: text("raw_title").notNull(),
    year: smallint("year"),
    seasonNumber: smallint("season_number"),
    episodeNumber: integer("episode_number"),
    reason: text("reason").notNull(),
    resolution: text("resolution").notNull().default("pending"),
    // O que o arquivo dizia sobre o item (#223), para confirmar a pendência
    // depois, em outra sessão, sem perder data nem nota. Tudo opcional: uma
    // linha antiga (da #221) fica sem esses campos.
    watchedAt: timestamp("watched_at", { withTimezone: true }),
    watchedAtPrecision: text("watched_at_precision"),
    ratingHalfStars: smallint("rating_half_stars"),
    watched: boolean("watched"),
    watchlist: boolean("watchlist"),
    seriesState: text("series_state"),
    // Até 5 candidatos do catálogo e o pré-selecionado (referências do
    // catálogo, nunca dado do arquivo).
    candidates: jsonb("candidates"),
    preselected: jsonb("preselected"),
    // Vezes assistidas além da primeira (#1001), que fica em `watched_at`:
    // lista de datas com precisão. Sem repetição, fica vazio.
    extraWatches: jsonb("extra_watches"),
    // Série de origem no arquivo (#582): junta os episódios e a própria série
    // numa decisão só, sem misturar séries de mesmo nome. Vazio em filme e nas
    // linhas anteriores à 0111.
    seriesTvdb: integer("series_tvdb"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check("import_unmatched_kind", inList(t.kind, IMPORT_UNMATCHED_KINDS)),
    check(
      "import_unmatched_reason",
      inList(t.reason, IMPORT_UNMATCHED_REASONS),
    ),
    check(
      "import_unmatched_resolution",
      inList(t.resolution, IMPORT_UNMATCHED_RESOLUTIONS),
    ),
    check(
      "import_unmatched_raw_title",
      sql`char_length(${t.rawTitle}) between 1 and ${sql.raw(String(IMPORT_RAW_TITLE_MAX))}`,
    ),
    check(
      "import_unmatched_numbers",
      sql`(${t.seasonNumber} is null or ${t.seasonNumber} >= 0) and (${t.episodeNumber} is null or ${t.episodeNumber} >= 0)`,
    ),
    check(
      "import_unmatched_year",
      sql`${t.year} is null or ${t.year} between 1870 and 2200`,
    ),
    check(
      "import_unmatched_precision",
      sql`${t.watchedAtPrecision} is null or ${t.watchedAtPrecision} in ('exact', 'day', 'unknown')`,
    ),
    // Mesma regra de `watch_events`: sem data se e só se a precisão é `unknown`.
    check(
      "import_unmatched_precision_matches_date",
      sql`${t.watchedAtPrecision} is null or (${t.watchedAt} is null) = (${t.watchedAtPrecision} = 'unknown')`,
    ),
    check(
      "import_unmatched_rating",
      sql`${t.ratingHalfStars} is null or ${t.ratingHalfStars} between 1 and 10`,
    ),
    check(
      "import_unmatched_series_state",
      sql`${t.seriesState} is null or ${t.seriesState} in ('watchlist', 'paused', 'dropped')`,
    ),
    check(
      "import_unmatched_candidates",
      sql`(${t.candidates} is null or jsonb_typeof(${t.candidates}) = 'array') and (${t.preselected} is null or jsonb_typeof(${t.preselected}) = 'object')`,
    ),
    check(
      "import_unmatched_extra_watches",
      sql`${t.extraWatches} is null or jsonb_typeof(${t.extraWatches}) = 'array'`,
    ),
    // Fila de revisão da pessoa: pendentes do lote.
    // Apagar o lote leva as pendências em cascata.
    index("import_unmatched_batch_idx").on(t.batchId),
    index("import_unmatched_user_batch_idx").on(
      t.userId,
      t.batchId,
      t.resolution,
    ),
    ownRowsOnly("import_unmatched", t.userId),
  ],
);

// O que um lote mudou em itens que a pessoa já tinha (#584), com o valor de
// antes e o de depois, para o desfazer devolver só o que ainda está como o
// lote deixou (se a pessoa mexeu depois, a escolha dela vale). A importação só
// preenche o que estava vazio ou sobe "Quero ver"; a escolha manual de "usar o
// do arquivo" (#524) vai reaproveitar a mesma tabela.
//
// `prev_value` e `new_value` são texto, no formato de cada `field`:
// `status` = status da biblioteca; `progress_watched_at` = data ISO; `event_watched_at` =
// `<data ISO>|<precisão>`; `rating` = meias estrelas. Nulo = vazio.
export const importChanges = pgTable(
  "import_changes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    batchId: uuid("batch_id")
      .notNull()
      .references(() => importBatches.id, { onDelete: "cascade" }),
    field: text("field").notNull(),
    titleId: uuid("title_id")
      .notNull()
      .references(() => titles.id, { onDelete: "restrict" }),
    // Nulo para filme e para estado de série.
    episodeId: uuid("episode_id").references(() => episodes.id, {
      onDelete: "restrict",
    }),
    // Só em `event_watched_at`: o registro do histórico que ganhou a data. Sem
    // chave estrangeira: se a pessoa apagar o registro, o desfazer só ignora.
    eventId: uuid("event_id"),
    prevValue: text("prev_value"),
    newValue: text("new_value"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check("import_changes_field", inList(t.field, IMPORT_CHANGE_FIELDS)),
    index("import_changes_batch_idx").on(t.batchId),
    ownRowsOnly("import_changes", t.userId),
  ],
);

// Custo de cada chamada da importação (#656): CPU do processo, tempo e itens.
// Só números, sem dados do arquivo. Serve para planejar a franquia de CPU da
// hospedagem; apagado junto com a conta.
export const importMetrics = pgTable(
  "import_metrics",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    action: text("action").notNull(),
    items: integer("items").notNull(),
    cpuMs: integer("cpu_ms").notNull(),
    wallMs: integer("wall_ms").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check(
      "import_metrics_action",
      sql`${t.action} in ('match', 'preview', 'apply')`,
    ),
    index("import_metrics_created_idx").on(t.createdAt),
    ownRowsOnly("import_metrics", t.userId),
  ],
);

// Fila da importação em segundo plano (#580): depois que a pessoa confirma a
// prévia, o servidor grava os itens mesmo com a tela fechada. Uma linha por
// lote, apagada em cascata com ele. Os itens (já normalizados e casados, nunca
// o arquivo) ficam em `import_job_chunks` só até serem gravados.
export const importJobs = pgTable(
  "import_jobs",
  {
    batchId: uuid("batch_id")
      .primaryKey()
      .references(() => importBatches.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    status: text("status").notNull().default("uploading"),
    totalItems: integer("total_items").notNull(),
    doneItems: integer("done_items").notNull().default(0),
    // Quem está gravando: enquanto o prazo vale, ninguém mais pega o lote.
    leaseUntil: timestamp("lease_until", { withTimezone: true }),
    // Tentativas seguidas sem avançar.
    attempts: smallint("attempts").notNull().default(0),
    errorCode: text("error_code"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check("import_jobs_status", inList(t.status, IMPORT_JOB_STATUSES)),
    check(
      "import_jobs_counts",
      sql`${t.totalItems} > 0 and ${t.doneItems} >= 0 and ${t.doneItems} <= ${t.totalItems} and ${t.attempts} >= 0`,
    ),
    check(
      "import_jobs_error_code",
      sql`${t.errorCode} is null or ${t.errorCode} ~ '^[A-Z][A-Z_]{0,39}$'`,
    ),
    // Um envio por pessoa de cada vez: dois ao mesmo tempo não disputam os
    // mesmos itens.
    uniqueIndex("import_jobs_user_active_unique")
      .on(t.userId)
      .where(sql`${t.status} in ('uploading', 'queued')`),
    ownRowsOnly("import_jobs", t.userId),
  ],
);

export const importJobChunks = pgTable(
  "import_job_chunks",
  {
    batchId: uuid("batch_id")
      .notNull()
      .references(() => importJobs.batchId, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    entries: jsonb("entries").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.batchId, t.position] }),
    check("import_job_chunks_position", sql`${t.position} >= 0`),
    check(
      "import_job_chunks_entries",
      sql`jsonb_typeof(${t.entries}) = 'array'`,
    ),
    ownRowsOnly("import_job_chunks", t.userId),
  ],
);
