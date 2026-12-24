import { sql } from "drizzle-orm";
import {
  bigserial,
  check,
  index,
  integer,
  pgPolicy,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { authenticatedRole } from "drizzle-orm/supabase";
import {
  MODERATION_ACTIONS,
  PROFILE_CLEAR_ACTIONS,
  PROFILE_FIELDS,
  SANCTION_KINDS,
  SUSPENSION_DAYS,
} from "@/contracts/moderation";
import {
  REPORT_DETAILS_MAX_LENGTH,
  REPORT_REASONS,
  REPORT_STATUSES,
  REPORT_TARGET_TYPES,
} from "@/contracts/report";
import { profiles } from "./profiles";
import { currentUserId } from "./rls";
import { canModerate } from "./early-access";

// Denúncias (#795, parte da moderação #89). Quem denuncia aponta um comentário
// ou um perfil, escolhe um motivo de uma lista fixa e pode juntar um texto
// curto.
//
// - `reporter_id`, `target_id` e `target_user_id` são uuid sem chave
//   estrangeira, como os registros de retenção do ADR-003, seção 9: a denúncia
//   é registro de moderação e sobrevive à exclusão do conteúdo e das contas.
//   `target_user_id` é a pessoa dona do alvo (autor do comentário ou o próprio
//   perfil), gravada na denúncia para a fila e as ações (#797).
// - Gravar só pela função `app.report_submit` (security definer): o cliente não
//   tem INSERT, UPDATE nem DELETE. A função confere se quem denuncia pode ver o
//   alvo, aplica o limite e não revela bloqueio nem perfil privado.
// - RLS: cada pessoa lê as próprias denúncias; quem modera (admin ou moderador) lê todas.
// - Uma denúncia por pessoa e alvo (a repetição não cria linha nem gasta
//   limite).
const list = (values: readonly string[]) =>
  sql.raw(values.map((v) => `'${v}'`).join(", "));

export const reports = pgTable(
  "reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reporterId: uuid("reporter_id").notNull(),
    targetType: text("target_type").notNull(),
    targetId: uuid("target_id").notNull(),
    targetUserId: uuid("target_user_id").notNull(),
    reason: text("reason").notNull(),
    details: text("details"),
    status: text("status").notNull().default("open"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check(
      "reports_target_type",
      sql`${t.targetType} in (${list(REPORT_TARGET_TYPES)})`,
    ),
    check("reports_reason", sql`${t.reason} in (${list(REPORT_REASONS)})`),
    check("reports_status", sql`${t.status} in (${list(REPORT_STATUSES)})`),
    check(
      "reports_details",
      sql`${t.details} is null or (char_length(${t.details}) between 1 and ${sql.raw(String(REPORT_DETAILS_MAX_LENGTH))} and ${t.details} ~ '[^[:space:]]')`,
    ),
    unique("reports_reporter_target_unique").on(
      t.reporterId,
      t.targetType,
      t.targetId,
    ),
    // Fila do moderador: abertas primeiro, mais antigas antes (#798).
    index("reports_status_created_idx").on(t.status, t.createdAt),
    index("reports_target_idx").on(t.targetType, t.targetId),
    pgPolicy("reports_select_own_or_moderator", {
      for: "select",
      to: authenticatedRole,
      using: sql`${t.reporterId} = ${currentUserId} or ${canModerate("reports")}`,
    }),
  ],
).enableRLS();

// Tentativas de denúncia, para o limite por pessoa. Só a função lê e grava.
export const reportAttempts = pgTable(
  "report_attempts",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("report_attempts_user_created_idx").on(t.userId, t.createdAt)],
).enableRLS();

// Limite de denúncias, uma linha por janela (`window_seconds` -> `max_count`).
// Os valores NUNCA ficam no repositório: cada ambiente os grava por SQL. Sem
// nenhuma linha, a função recusa (falha fechada).
export const reportLimits = pgTable(
  "report_limits",
  {
    windowSeconds: integer("window_seconds").primaryKey(),
    maxCount: integer("max_count").notNull(),
  },
  (t) => [
    check("report_limits_window_positive", sql`${t.windowSeconds} > 0`),
    check("report_limits_max_positive", sql`${t.maxCount} > 0`),
  ],
).enableRLS();

// Ações do moderador (#797, parte da moderação #89): quem agiu, com qual cargo
// e permissão, o quê, sobre qual alvo e por quê. Só `app.moderation_act`
// grava; quem tem a permissão `reports` lê. Sem chave estrangeira: é registro
// de moderação e sobrevive à exclusão do conteúdo e das contas (ADR-003,
// seção 9). `target_user_id` guarda a pessoa moderada, base do aviso e da
// contestação (#799).
export const moderationActions = pgTable(
  "moderation_actions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Nulo na sanção aplicada direto ao perfil, sem denúncia (#801).
    reportId: uuid("report_id"),
    actorId: uuid("actor_id").notNull(),
    actorRole: text("actor_role").notNull(),
    permission: text("permission").notNull(),
    action: text("action").notNull(),
    targetType: text("target_type").notNull(),
    targetId: uuid("target_id").notNull(),
    targetUserId: uuid("target_user_id").notNull(),
    reason: text("reason").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check(
      "moderation_actions_action",
      sql`${t.action} in (${list([
        ...MODERATION_ACTIONS,
        ...SANCTION_KINDS,
        ...PROFILE_CLEAR_ACTIONS,
      ])})`,
    ),
    check(
      "moderation_actions_actor_role",
      sql`${t.actorRole} in ('admin', 'moderator')`,
    ),
    check(
      "moderation_actions_reason",
      sql`char_length(${t.reason}) between 1 and 500 and ${t.reason} ~ '[^[:space:]]'`,
    ),
    index("moderation_actions_report_idx").on(t.reportId),
    index("moderation_actions_target_user_idx").on(t.targetUserId, t.createdAt),
    pgPolicy("moderation_actions_select_moderator", {
      for: "select",
      to: authenticatedRole,
      using: canModerate("reports"),
    }),
  ],
).enableRLS();

// Contestação de uma ação do moderador (#799, parte da moderação #89): a pessoa
// moderada contesta uma vez cada ação sobre o próprio comentário e outra
// pessoa com a permissão `reports` decide. Só as funções `app.moderation_contest_*`
// gravam; a pessoa lê as próprias contestações e quem tem `reports` lê todas.
// Sem chave estrangeira (registro de moderação, ADR-003, seção 9).
export const moderationContests = pgTable(
  "moderation_contests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actionId: uuid("action_id").notNull(),
    userId: uuid("user_id").notNull(),
    message: text("message").notNull(),
    status: text("status").notNull().default("open"),
    reviewerId: uuid("reviewer_id"),
    reviewerRole: text("reviewer_role"),
    reviewReason: text("review_reason"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  },
  (t) => [
    check(
      "moderation_contests_status",
      sql`${t.status} in ('open', 'upheld', 'reversed')`,
    ),
    check(
      "moderation_contests_message",
      sql`char_length(${t.message}) between 1 and 500 and ${t.message} ~ '[^[:space:]]'`,
    ),
    unique("moderation_contests_action_unique").on(t.actionId),
    index("moderation_contests_status_idx").on(t.status, t.createdAt),
    pgPolicy("moderation_contests_select_own_or_moderator", {
      for: "select",
      to: authenticatedRole,
      using: sql`${t.userId} = ${currentUserId} or ${canModerate("reports")}`,
    }),
  ],
).enableRLS();

// Última vez em que a pessoa abriu os avisos da moderação (ponto no menu).
export const moderationNoticeViews = pgTable("moderation_notice_views", {
  userId: uuid("user_id").primaryKey(),
  seenAt: timestamp("seen_at", { withTimezone: true }).notNull().defaultNow(),
}).enableRLS();

// Sanções sobre a conta (#801, parte da moderação #89): advertência, suspensão
// com prazo (1, 7 ou 30 dias) e banimento. Cada sanção nasce junto de uma linha
// em `moderation_actions` (`action_id`), que é a base do aviso e da contestação
// (#799). Só `app.moderation_sanction_*` e a decisão da contestação gravam; a
// pessoa lê as próprias e quem tem `sanctions` lê todas. Sem chave estrangeira
// (registro de moderação, ADR-003, seção 9). `lifted_at` é preenchido quando
// uma contestação desfaz a sanção ou quem tem permissão a revoga.
export const accountSanctions = pgTable(
  "account_sanctions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actionId: uuid("action_id").notNull(),
    userId: uuid("user_id").notNull(),
    kind: text("kind").notNull(),
    days: integer("days"),
    startsAt: timestamp("starts_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    liftedAt: timestamp("lifted_at", { withTimezone: true }),
    liftedBy: uuid("lifted_by"),
    liftReason: text("lift_reason"),
  },
  (t) => [
    check(
      "account_sanctions_kind",
      sql`${t.kind} in (${list(SANCTION_KINDS)})`,
    ),
    check(
      "account_sanctions_term",
      sql`(${t.kind} = 'suspend' and ${t.days} in (${sql.raw(SUSPENSION_DAYS.join(", "))}) and ${t.endsAt} is not null) or (${t.kind} <> 'suspend' and ${t.days} is null and ${t.endsAt} is null)`,
    ),
    check(
      "account_sanctions_lift_reason",
      sql`${t.liftReason} is null or (char_length(${t.liftReason}) between 1 and 500 and ${t.liftReason} ~ '[^[:space:]]')`,
    ),
    unique("account_sanctions_action_unique").on(t.actionId),
    index("account_sanctions_user_idx").on(t.userId, t.startsAt),
    uniqueIndex("account_sanctions_one_active_ban")
      .on(t.userId)
      .where(sql`${t.kind} = 'ban' and ${t.liftedAt} is null`),
    pgPolicy("account_sanctions_select_own_or_moderator", {
      for: "select",
      to: authenticatedRole,
      using: sql`${t.userId} = ${currentUserId} or ${canModerate("sanctions")}`,
    }),
  ],
).enableRLS();

// O que a moderação tirou de um perfil (#817): o valor anterior, para a pessoa
// ver no aviso, para desfazer pela contestação e para o banco recusar que ela
// grave o mesmo valor de novo. Alcançada só por funções security definer. É
// dado pessoal: some junto com a conta.
export const profileContentRemovals = pgTable(
  "profile_content_removals",
  {
    actionId: uuid("action_id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    field: text("field").notNull(),
    previousValue: text("previous_value").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check(
      "profile_content_removals_field",
      sql`${t.field} in (${list(PROFILE_FIELDS)})`,
    ),
    index("profile_content_removals_user_idx").on(t.userId),
  ],
).enableRLS();
