import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { profiles } from "./profiles";

// E-mails do app (#783, épica #910). As duas tabelas são internas: ninguém as
// lê nem grava pelo cliente (sem grant para `authenticated`). Quem as usa são
// as funções `app.email_*` (security definer, só `flomo_app` executa), na
// migration 0085.
//
// - `email_preferences`: só a escolha de quem NÃO quer receber avisos por
//   e-mail. Sem linha = recebe. A página de preferências (#829) lê e grava
//   daqui.
// - `email_notice_sends`: um registro por aviso e pessoa, gravado ANTES do
//   envio. A chave primária é o que impede o reenvio, mesmo com duas
//   execuções ao mesmo tempo. Se o envio falha, o registro é desfeito.
export const emailPreferences = pgTable("email_preferences", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => profiles.id, { onDelete: "cascade" }),
  announcements: boolean("announcements").notNull().default(true),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
}).enableRLS();

export const emailNoticeSends = pgTable(
  "email_notice_sends",
  {
    noticeId: text("notice_id").notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    sentAt: timestamp("sent_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({
      name: "email_notice_sends_pk",
      columns: [t.noticeId, t.userId],
    }),
    check(
      "email_notice_sends_notice_id_format",
      sql`${t.noticeId} ~ '^[a-z0-9][a-z0-9-]{0,63}$'`,
    ),
  ],
).enableRLS();

// E-mail das notificações essenciais (#828). Um registro por pessoa, tipo e
// origem, gravado ANTES do envio: impede o reenvio e conta o limite diário do
// pedido de seguir. `source_id` é o id da notificação (moderação) ou de quem
// pediu para seguir, sem chave estrangeira. Interna, como as tabelas acima: só
// as funções `app.notification_email_*` a usam.
export const notificationEmailSends = pgTable(
  "notification_email_sends",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    sourceId: uuid("source_id").notNull(),
    sentAt: timestamp("sent_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({
      name: "notification_email_sends_pk",
      columns: [t.userId, t.type, t.sourceId],
    }),
    check(
      "notification_email_sends_type",
      sql`${t.type} in ('follow_request', 'moderation_notice', 'moderation_sanction', 'contest_outcome')`,
    ),
    index("notification_email_sends_type_sent_idx").on(t.type, t.sentAt),
  ],
).enableRLS();
