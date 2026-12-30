import { sql } from "drizzle-orm";
import {
  bigserial,
  boolean,
  check,
  index,
  integer,
  pgPolicy,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { authenticatedRole } from "drizzle-orm/supabase";
import { profiles } from "./profiles";
import { currentUserId } from "./rls";

// Ponteiros para quem fez algo (`granted_by`, `decided_by`, `created_by` e,
// na auditoria, `actor_id` e `target_user_id`) são uuid sem chave estrangeira,
// como os registros de retenção do ADR-003, seção 9: com FK em cascata, apagar
// a conta de quem administra apagaria o que a pessoa criou e o histórico; com
// `set null`, o teste de exclusão de conta exige cascata. O id fica solto, sem
// dado pessoal ligado a ele depois da exclusão.
//
// Acesso antecipado por usuário (#449): funcionalidade nova entra na `main`
// desligada e só quem está no programa a vê, com a mesma conta e os mesmos
// dados de produção. Modelo de programa único (decisão de produto,
// 2026-12-05): cada funcionalidade tem um estado (`off`, `early_access` ou
// `all`) e quem está em `early_access_members` vê todas as de
// `early_access`. Sem selo para o usuário.
//
// A decisão "está liberada para esta pessoa?" é de `app.feature_enabled(key)`,
// que lê as tabelas abaixo (security definer); as policies fecham o acesso
// direto, então só quem administra lê ou grava, e a pessoa comum só lê a
// própria linha de membro e a de pedido.

// Quem administra: `app.is_admin()` (security definer, ver a migration).
// Sempre como subquery, como `currentUserId`.
export const isAdmin = sql`(select app.is_admin())`;

// Quem tem a permissão de moderação `key` (`app.has_permission`, migration
// 0070): `admin` sempre; `moderator` só se a recebeu. A chave é sempre um
// literal do código, nunca entrada de usuário (por isso o `sql.raw` aqui).
export const canModerate = (key: "reports" | "sanctions") =>
  sql`(select app.has_permission(${sql.raw(`'${key}'`)}))`;

// Papéis de quem administra ou modera o Flomo (ADR-003, seção 8): `admin` e
// `moderator` (#671), um papel por pessoa. Sem policy nem privilégio de escrita:
// `admin` é concedido à mão, por SQL em cada ambiente (sem dado pessoal no
// repositório); `moderator` é atribuído e removido por quem é `admin`, pelas
// funções `app.moderator_assign` e `app.moderator_remove` (auditadas em
// `role_audit`).
export const userRoles = pgTable(
  "user_roles",
  {
    userId: uuid("user_id")
      .primaryKey()
      .references(() => profiles.id, { onDelete: "cascade" }),
    role: text("role").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check("user_roles_role", sql`${t.role} in ('admin', 'moderator')`),
    // Uma única policy de leitura (0079): a própria linha ou qualquer uma para
    // quem é admin.
    pgPolicy("user_roles_select", {
      for: "select",
      to: authenticatedRole,
      using: sql`${t.userId} = ${currentUserId} or ${isAdmin}`,
    }),
  ],
);

// Auditoria dos papéis (#671): quem atribuiu ou removeu qual papel de quem. Só
// o gatilho de `user_roles` grava; só `admin` lê. Sem chave estrangeira, para
// sobreviver à exclusão de conta. `actor_id` nulo = alteração direta no banco.
export const roleAudit = pgTable(
  "role_audit",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    actorId: uuid("actor_id"),
    action: text("action").notNull(),
    targetUserId: uuid("target_user_id").notNull(),
    role: text("role").notNull(),
    // Permissão concedida ou revogada (ações `permission_*`); nulo nas demais.
    detail: text("detail"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("role_audit_created_idx").on(t.createdAt),
    pgPolicy("role_audit_admin_select", {
      for: "select",
      to: authenticatedRole,
      using: isAdmin,
    }),
  ],
).enableRLS();

// Funcionalidades com acesso antecipado. `key` é a chave usada no código.
export const earlyAccessFeatures = pgTable(
  "early_access_features",
  {
    key: text("key").primaryKey(),
    name: text("name").notNull(),
    description: text("description"),
    // `off` (padrão): ninguém vê; `early_access`: só o programa; `all`:
    // liberada a todos (fim da janela de 14 dias).
    state: text("state").notNull().default("off"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    // Mantido pelo trigger app.set_updated_at.
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check(
      "early_access_features_key",
      sql`${t.key} ~ '^[a-z][a-z0-9-]{1,39}$'`,
    ),
    check(
      "early_access_features_name",
      sql`char_length(${t.name}) between 1 and 80`,
    ),
    check(
      "early_access_features_description",
      sql`${t.description} is null or char_length(${t.description}) between 1 and 300`,
    ),
    check(
      "early_access_features_state",
      sql`${t.state} in ('off', 'early_access', 'all')`,
    ),
    pgPolicy("early_access_features_admin_all", {
      for: "all",
      to: authenticatedRole,
      using: isAdmin,
      withCheck: isAdmin,
    }),
  ],
);

// Quem está no programa. `source` diz como entrou; `granted_by` é quem
// liberou (nulo se foi por código de convite ou se a pessoa saiu).
export const earlyAccessMembers = pgTable(
  "early_access_members",
  {
    userId: uuid("user_id")
      .primaryKey()
      .references(() => profiles.id, { onDelete: "cascade" }),
    source: text("source").notNull(),
    grantedBy: uuid("granted_by"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check(
      "early_access_members_source",
      sql`${t.source} in ('manual', 'request', 'invite')`,
    ),
    pgPolicy("early_access_members_select_own_or_admin", {
      for: "select",
      to: authenticatedRole,
      using: sql`${t.userId} = ${currentUserId} or ${isAdmin}`,
    }),
    pgPolicy("early_access_members_admin_insert", {
      for: "insert",
      to: authenticatedRole,
      withCheck: sql`${isAdmin} and ${t.grantedBy} = ${currentUserId}`,
    }),
    pgPolicy("early_access_members_admin_delete", {
      for: "delete",
      to: authenticatedRole,
      using: isAdmin,
    }),
  ],
);

// Pedidos de acesso: um por pessoa. Nasce `pending`; quem administra aprova
// ou recusa, nunca o próprio pedido.
export const earlyAccessRequests = pgTable(
  "early_access_requests",
  {
    userId: uuid("user_id")
      .primaryKey()
      .references(() => profiles.id, { onDelete: "cascade" }),
    status: text("status").notNull().default("pending"),
    decidedBy: uuid("decided_by"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check(
      "early_access_requests_status",
      sql`${t.status} in ('pending', 'approved', 'denied')`,
    ),
    // Pendente não tem decisão; decidido tem data.
    check(
      "early_access_requests_decided",
      sql`(${t.status} = 'pending') = (${t.decidedAt} is null)`,
    ),
    pgPolicy("early_access_requests_select_own_or_admin", {
      for: "select",
      to: authenticatedRole,
      using: sql`${t.userId} = ${currentUserId} or ${isAdmin}`,
    }),
    pgPolicy("early_access_requests_insert_own", {
      for: "insert",
      to: authenticatedRole,
      withCheck: sql`${t.userId} = ${currentUserId} and ${t.status} = 'pending' and ${t.decidedBy} is null and ${t.decidedAt} is null`,
    }),
    pgPolicy("early_access_requests_admin_update", {
      for: "update",
      to: authenticatedRole,
      using: sql`${isAdmin} and ${t.userId} <> ${currentUserId}`,
      withCheck: sql`${isAdmin} and ${t.userId} <> ${currentUserId} and ${t.decidedBy} = ${currentUserId}`,
    }),
  ],
);

// Códigos de convite. Só o hash (SHA-256 em hexadecimal) do código é
// guardado; o texto aparece uma única vez, na criação, para quem administra.
export const earlyAccessCodes = pgTable(
  "early_access_codes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    codeHash: text("code_hash").notNull().unique(),
    maxUses: integer("max_uses").notNull(),
    usedCount: integer("used_count").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    active: boolean("active").notNull().default(true),
    createdBy: uuid("created_by"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check("early_access_codes_hash", sql`${t.codeHash} ~ '^[0-9a-f]{64}$'`),
    check("early_access_codes_max_uses", sql`${t.maxUses} between 1 and 1000`),
    check(
      "early_access_codes_used_count",
      sql`${t.usedCount} between 0 and ${t.maxUses}`,
    ),
    pgPolicy("early_access_codes_admin_select", {
      for: "select",
      to: authenticatedRole,
      using: isAdmin,
    }),
    // Nasce com contagem zero e com quem criou como autor.
    pgPolicy("early_access_codes_admin_insert", {
      for: "insert",
      to: authenticatedRole,
      withCheck: sql`${isAdmin} and ${t.usedCount} = 0 and ${t.createdBy} = ${currentUserId}`,
    }),
    // Só dá para desativar ou mudar limite e validade; o resgate (contagem)
    // passa por função própria.
    pgPolicy("early_access_codes_admin_update", {
      for: "update",
      to: authenticatedRole,
      using: isAdmin,
      withCheck: isAdmin,
    }),
  ],
);

// Quem resgatou qual código. Gravado só pela função de resgate; leitura de
// quem administra.
export const earlyAccessRedemptions = pgTable(
  "early_access_redemptions",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    codeId: uuid("code_id")
      .notNull()
      .references(() => earlyAccessCodes.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("early_access_redemptions_code_idx").on(t.codeId),
    pgPolicy("early_access_redemptions_admin_select", {
      for: "select",
      to: authenticatedRole,
      using: isAdmin,
    }),
  ],
);

// Auditoria simples: quem liberou, revogou, decidiu ou criou o quê e quando.
// Preenchida por gatilhos (security definer); só quem administra lê. `actor`
// nulo = ação do sistema (ex.: resgate de código).
export const earlyAccessAudit = pgTable(
  "early_access_audit",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    actorId: uuid("actor_id"),
    action: text("action").notNull(),
    targetUserId: uuid("target_user_id"),
    ref: text("ref"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("early_access_audit_created_idx").on(t.createdAt),
    pgPolicy("early_access_audit_admin_select", {
      for: "select",
      to: authenticatedRole,
      using: isAdmin,
    }),
  ],
);

// Tentativas de resgate de código, para o limite de volume (guardam só quem
// tentou e quando). Só a função de resgate (security definer) lê e grava;
// o cliente não tem privilégio nem policy. Mesmo desenho de `follow_attempts`.
export const earlyAccessAttempts = pgTable(
  "early_access_attempts",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("early_access_attempts_user_created_idx").on(t.userId, t.createdAt),
  ],
).enableRLS();

// Configuração do limite de resgates, uma linha por janela (`window_seconds`
// -> `max_count`). Os valores NUNCA ficam no repositório: cada ambiente os
// grava por SQL. Sem nenhuma linha, o resgate é recusado (falha fechada).
export const earlyAccessLimits = pgTable(
  "early_access_limits",
  {
    windowSeconds: integer("window_seconds").primaryKey(),
    maxCount: integer("max_count").notNull(),
  },
  (t) => [
    check("early_access_limits_window_positive", sql`${t.windowSeconds} > 0`),
    check("early_access_limits_max_positive", sql`${t.maxCount} > 0`),
  ],
).enableRLS();

// Permissões de quem é `moderator` (#671): cada pessoa tem as suas, sem
// exclusão entre elas; `admin` vale como todas. Só o formato da chave é
// checado no banco (letras minúsculas e sublinhado), para permissão nova não
// exigir migration: a lista válida fica em `src/contracts/moderation.ts`. Sem
// privilégio de escrita para o cliente: só `app.moderator_grant` e
// `app.moderator_revoke` (só admin, auditadas). Sair do papel de moderador
// apaga as permissões (cascata).
export const moderatorPermissions = pgTable(
  "moderator_permissions",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => userRoles.userId, { onDelete: "cascade" }),
    permission: text("permission").notNull(),
    grantedBy: uuid("granted_by"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.permission] }),
    check(
      "moderator_permissions_format",
      sql`${t.permission} ~ '^[a-z][a-z_]{1,39}$'`,
    ),
    pgPolicy("moderator_permissions_select_own_or_admin", {
      for: "select",
      to: authenticatedRole,
      using: sql`${t.userId} = ${currentUserId} or ${isAdmin}`,
    }),
  ],
).enableRLS();

// Opinião de quem testa (#645). Uma resposta de cartão por pessoa e
// funcionalidade (índice parcial); pelo botão, quantas quiser. Ninguém edita.
// O texto é livre e só a própria pessoa e quem administra o leem.
export const featureFeedback = pgTable(
  "feature_feedback",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    featureKey: text("feature_key")
      .notNull()
      .references(() => earlyAccessFeatures.key, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    rating: smallint("rating"),
    comment: text("comment"),
    wouldUseWeekly: text("would_use_weekly"),
    // Resposta fixa da pergunta própria de cada funcionalidade.
    extraAnswer: text("extra_answer"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("feature_feedback_card_uq")
      .on(t.userId, t.featureKey)
      .where(sql`${t.kind} = 'card'`),
    index("feature_feedback_feature_created_idx").on(t.featureKey, t.createdAt),
    index("feature_feedback_user_idx").on(t.userId),
    check("feature_feedback_kind", sql`${t.kind} in ('card', 'button')`),
    check("feature_feedback_rating", sql`${t.rating} between 1 and 5`),
    check(
      "feature_feedback_comment",
      sql`char_length(${t.comment}) between 1 and 1000`,
    ),
    check(
      "feature_feedback_would_use",
      sql`${t.wouldUseWeekly} in ('yes', 'maybe', 'no')`,
    ),
    check(
      "feature_feedback_extra",
      sql`char_length(${t.extraAnswer}) between 1 and 40`,
    ),
    pgPolicy("feature_feedback_select_own_or_admin", {
      for: "select",
      to: authenticatedRole,
      using: sql`${t.userId} = ${currentUserId} or ${isAdmin}`,
    }),
    pgPolicy("feature_feedback_insert_own", {
      for: "insert",
      to: authenticatedRole,
      withCheck: sql`${t.userId} = ${currentUserId} and app.feature_enabled(${t.featureKey})`,
    }),
    pgPolicy("feature_feedback_delete_own", {
      for: "delete",
      to: authenticatedRole,
      using: sql`${t.userId} = ${currentUserId}`,
    }),
  ],
);

// Sinais de uso (#645): só quem, qual funcionalidade, o que e quando. Nunca
// título, nota ou texto.
export const featureUsageEvents = pgTable(
  "feature_usage_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    featureKey: text("feature_key")
      .notNull()
      .references(() => earlyAccessFeatures.key, { onDelete: "cascade" }),
    event: text("event").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("feature_usage_events_feature_idx").on(t.featureKey, t.event),
    index("feature_usage_events_user_idx").on(t.userId),
    check(
      "feature_usage_events_event",
      sql`${t.event} in ('activated', 'completed', 'abandoned', 'undone')`,
    ),
    pgPolicy("feature_usage_events_select_own_or_admin", {
      for: "select",
      to: authenticatedRole,
      using: sql`${t.userId} = ${currentUserId} or ${isAdmin}`,
    }),
    pgPolicy("feature_usage_events_insert_own", {
      for: "insert",
      to: authenticatedRole,
      withCheck: sql`${t.userId} = ${currentUserId} and app.feature_enabled(${t.featureKey})`,
    }),
    pgPolicy("feature_usage_events_delete_own", {
      for: "delete",
      to: authenticatedRole,
      using: sql`${t.userId} = ${currentUserId}`,
    }),
  ],
);
