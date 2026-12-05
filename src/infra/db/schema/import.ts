import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  pgTable,
  smallint,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import {
  IMPORT_BATCH_STATUSES,
  IMPORT_FILE_FORMAT_MAX,
  IMPORT_RAW_TITLE_MAX,
  IMPORT_SOURCES,
  IMPORT_UNMATCHED_KINDS,
  IMPORT_UNMATCHED_REASONS,
  IMPORT_UNMATCHED_RESOLUTIONS,
} from "@/domain/import/values";
import { inList } from "./in-list";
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
