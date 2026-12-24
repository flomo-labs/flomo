import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  integer,
  pgPolicy,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { authenticatedRole } from "drizzle-orm/supabase";
import { profiles } from "./profiles";
import { currentUserId } from "./rls";

// Ideias e votação em /em-breve (#265, épica #909).
//
// - `feature_ideas`: sugestões da comunidade (`origin = community`, nascem
//   `pending_review`) e itens da equipe (`origin = team`, o roadmap antigo).
//   Quem sugeriu sai com a exclusão da conta: `author_id` fica nulo.
// - `feature_idea_votes`: um voto por pessoa e ideia (chave primária). A
//   contagem fica em `feature_ideas.vote_count`, mantida por gatilho.
// - Leitura pública e escrita só pelas funções `app.idea_*` (security definer,
//   migration 0082): visitante não tem acesso às tabelas. O cliente logado só
//   lê o que a RLS deixa (ideias publicadas, as próprias e, para quem tem a
//   permissão `ideas`, todas) e nunca escreve direto.
// - `idea_limits` e `idea_attempts` são internas: limites anti-abuso gravados
//   por ambiente (fora do repositório) e as tentativas recentes de cada pessoa.
export const featureIdeas = pgTable(
  "feature_ideas",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    authorId: uuid("author_id").references(() => profiles.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    // Título em minúsculas e sem espaço repetido, para achar duplicata exata.
    titleKey: text("title_key").notNull(),
    description: text("description"),
    status: text("status").notNull().default("pending_review"),
    origin: text("origin").notNull().default("community"),
    progress: integer("progress"),
    declineReason: text("decline_reason"),
    mergedIntoId: uuid("merged_into_id"),
    voteCount: integer("vote_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    statusChangedAt: timestamp("status_changed_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
    shippedAt: timestamp("shipped_at", { withTimezone: true }),
  },
  (t) => [
    foreignKey({
      columns: [t.mergedIntoId],
      foreignColumns: [t.id],
      name: "feature_ideas_merged_into_fk",
    }).onDelete("set null"),
    check(
      "feature_ideas_title_length",
      sql`char_length(${t.title}) between 5 and 80`,
    ),
    check(
      "feature_ideas_description_length",
      sql`${t.description} is null or char_length(${t.description}) between 1 and 500`,
    ),
    check(
      "feature_ideas_no_links",
      sql`${t.title} !~* '(https?://|www\\.)' and coalesce(${t.description}, '') !~* '(https?://|www\\.)'`,
    ),
    check(
      "feature_ideas_status",
      sql`${t.status} in ('pending_review', 'open', 'exploring', 'planned', 'in_development', 'shipped', 'declined', 'merged')`,
    ),
    check("feature_ideas_origin", sql`${t.origin} in ('community', 'team')`),
    check(
      "feature_ideas_progress",
      sql`${t.progress} is null or (${t.progress} between 0 and 100 and ${t.status} = 'in_development')`,
    ),
    check(
      "feature_ideas_decline_reason",
      sql`${t.declineReason} is null or (${t.status} = 'declined' and char_length(${t.declineReason}) between 1 and 200)`,
    ),
    check(
      "feature_ideas_merged_target",
      sql`${t.mergedIntoId} is null or ${t.status} = 'merged'`,
    ),
    check("feature_ideas_vote_count", sql`${t.voteCount} >= 0`),
    index("feature_ideas_status_votes_idx").on(
      t.status,
      t.voteCount.desc(),
      t.createdAt,
    ),
    index("feature_ideas_author_idx").on(t.authorId, t.createdAt.desc()),
    index("feature_ideas_title_key_idx").on(t.titleKey),
    pgPolicy("feature_ideas_select", {
      for: "select",
      to: authenticatedRole,
      using: sql`${t.status} in ('open', 'exploring', 'planned', 'in_development', 'shipped') or ${t.authorId} = ${currentUserId} or (select app.has_permission('ideas'))`,
    }),
  ],
);

export const featureIdeaVotes = pgTable(
  "feature_idea_votes",
  {
    ideaId: uuid("idea_id")
      .notNull()
      .references(() => featureIdeas.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.ideaId, t.userId] }),
    index("feature_idea_votes_user_idx").on(t.userId),
    // Quem votou nunca é exposto: cada pessoa lê só os próprios votos.
    pgPolicy("feature_idea_votes_select_own", {
      for: "select",
      to: authenticatedRole,
      using: sql`${t.userId} = ${currentUserId}`,
    }),
  ],
);

// Limites anti-abuso (valores por ambiente, fora do repositório). `suggest` e
// `vote` têm janela em segundos; `pending` limita as ideias pendentes ao mesmo
// tempo e não tem janela. Sem linha, a função recusa (falha fechada).
export const ideaLimits = pgTable(
  "idea_limits",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    kind: text("kind").notNull(),
    windowSeconds: integer("window_seconds"),
    maxCount: integer("max_count").notNull(),
  },
  (t) => [
    check("idea_limits_kind", sql`${t.kind} in ('suggest', 'vote', 'pending')`),
    check(
      "idea_limits_window",
      sql`(${t.kind} = 'pending' and ${t.windowSeconds} is null) or (${t.kind} <> 'pending' and ${t.windowSeconds} > 0)`,
    ),
    check("idea_limits_max_positive", sql`${t.maxCount} > 0`),
    uniqueIndex("idea_limits_unique").on(
      t.kind,
      sql`coalesce(${t.windowSeconds}, 0)`,
    ),
  ],
).enableRLS();

export const ideaAttempts = pgTable(
  "idea_attempts",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check("idea_attempts_kind", sql`${t.kind} in ('suggest', 'vote')`),
    index("idea_attempts_user_kind_idx").on(t.userId, t.kind, t.createdAt),
  ],
).enableRLS();

// Ordem manual da página (#933), definida por quem tem a permissão `ideas`.
// Fica fora de `feature_ideas` porque quem está logado lê aquela tabela direto
// (RLS) e a ordem não pode ser lida sem a permissão: só as funções
// `security definer` alcançam esta (`revoke all` na migration).
export const ideaPositions = pgTable(
  "idea_positions",
  {
    ideaId: uuid("idea_id")
      .primaryKey()
      .references(() => featureIdeas.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
  },
  (t) => [check("idea_positions_positive", sql`${t.position} > 0`)],
).enableRLS();
