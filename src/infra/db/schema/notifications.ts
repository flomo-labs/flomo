import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  primaryKey,
  pgPolicy,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { authenticatedRole } from "drizzle-orm/supabase";
import { profiles } from "./profiles";
import { currentUserId } from "./rls";

// Notificações (#823, épica #87): uma linha por notificação, da pessoa que a
// recebe (`user_id`).
//
// - Só `app.notification_create` (security definer, sem EXECUTE para o cliente)
//   insere; a dona lê (RLS) e marca como lida pelas funções
//   `app.notification_mark_read` e `app.notifications_mark_all_read`.
// - `actor_id` é quem agiu (seguiu, curtiu). Os tipos de moderação nunca
//   guardam ator: o banco recusa. Nunca há quem denunciou nem quem moderou.
// - `target_type`/`target_id` apontam para onde levar a pessoa; sem chave
//   estrangeira, porque o alvo pode ser comentário, perfil ou ação.
// - `group_key`: notificações agrupadas ("4 pessoas curtiram seu comentário")
//   reúnem-se numa linha não lida por (`user_id`, `group_key`); `actor_ids`
//   guarda as pessoas do grupo, sem repetir.
// - Tipo: o banco confere só o formato; a lista fica em `contracts/`.
export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    actorId: uuid("actor_id").references(() => profiles.id, {
      onDelete: "cascade",
    }),
    // Todas as pessoas do grupo, na ordem em que chegaram (até 100). Sem
    // duplicata: quem repete a ação não conta de novo. `actor_id` é a mais
    // recente.
    actorIds: uuid("actor_ids")
      .array()
      .notNull()
      .default(sql`'{}'::uuid[]`),
    targetType: text("target_type"),
    targetId: uuid("target_id"),
    groupKey: text("group_key"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    readAt: timestamp("read_at", { withTimezone: true }),
  },
  (t) => [
    check("notifications_type_format", sql`${t.type} ~ '^[a-z][a-z_]{0,39}$'`),
    check(
      "notifications_target_type_format",
      sql`${t.targetType} is null or ${t.targetType} ~ '^[a-z][a-z_]{0,39}$'`,
    ),
    check(
      "notifications_group_key_length",
      sql`${t.groupKey} is null or char_length(${t.groupKey}) between 1 and 120`,
    ),
    check(
      "notifications_actor_ids_max",
      sql`cardinality(${t.actorIds}) <= 100`,
    ),
    check(
      "notifications_no_actor_for_moderation",
      sql`${t.type} not in ('moderation_notice', 'moderation_sanction', 'report_outcome', 'contest_outcome') or ${t.actorId} is null`,
    ),
    index("notifications_user_created_idx").on(
      t.userId,
      t.createdAt.desc(),
      t.id.desc(),
    ),
    // Contagem de não lidas barata.
    index("notifications_unread_idx")
      .on(t.userId, t.createdAt.desc())
      .where(sql`${t.readAt} is null`),
    uniqueIndex("notifications_unread_group_unique")
      .on(t.userId, t.groupKey)
      .where(sql`${t.readAt} is null and ${t.groupKey} is not null`),
    pgPolicy("notifications_select_own", {
      for: "select",
      to: authenticatedRole,
      using: sql`${t.userId} = ${currentUserId}`,
    }),
  ],
).enableRLS();

// Preferências de notificação (#825, épica #87): só as ESCOLHAS que fogem do
// padrão. Sem linha = ligado, então tipo novo já nasce ligado sem migration. A
// pessoa lê as próprias linhas (RLS) e grava pelas funções
// `app.notification_preference_set`, que recusa os tipos fixos (moderação,
// retorno da denúncia, contestação). `app.notification_create` não cria a
// notificação de quem a desligou. `channel` deixa pronto o e-mail (#828).
export const notificationPreferences = pgTable(
  "notification_preferences",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    channel: text("channel").notNull().default("in_app"),
    enabled: boolean("enabled").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({
      name: "notification_preferences_pk",
      columns: [t.userId, t.type, t.channel],
    }),
    check(
      "notification_preferences_type_format",
      sql`${t.type} ~ '^[a-z][a-z_]{0,39}$'`,
    ),
    check(
      "notification_preferences_channel",
      sql`${t.channel} in ('in_app', 'email')`,
    ),
    pgPolicy("notification_preferences_select_own", {
      for: "select",
      to: authenticatedRole,
      using: sql`${t.userId} = ${currentUserId}`,
    }),
  ],
).enableRLS();
