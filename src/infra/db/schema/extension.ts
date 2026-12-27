import { sql } from "drizzle-orm";
import {
  check,
  index,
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

// Tokens da extensão de navegador (#225). Só o hash SHA-256 é guardado: o valor
// aparece uma vez, na criação. Revogar preenche `revoked_at`. A rota da
// extensão não tem sessão e resolve o token por `app.use_extension_token`
// (na migration que cria a tabela). Morre em cascata com o perfil.
export const extensionTokens = pgTable(
  "extension_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    // Identifica o navegador ou aparelho na lista de tokens.
    name: text("name").notNull(),
    tokenHash: text("token_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (t) => [
    check(
      "extension_tokens_name_length",
      sql`char_length(${t.name}) between 1 and 40`,
    ),
    check(
      "extension_tokens_hash_format",
      sql`${t.tokenHash} ~ '^[0-9a-f]{64}$'`,
    ),
    uniqueIndex("extension_tokens_hash_uniq").on(t.tokenHash),
    index("extension_tokens_user_idx").on(t.userId),
    // Sem policy de delete: o token revogado fica para auditoria.
    pgPolicy("extension_tokens_select_own", {
      for: "select",
      to: authenticatedRole,
      using: sql`${t.userId} = ${currentUserId}`,
    }),
    pgPolicy("extension_tokens_insert_own", {
      for: "insert",
      to: authenticatedRole,
      withCheck: sql`${t.userId} = ${currentUserId} and ${t.revokedAt} is null`,
    }),
    // Só revoga: um token revogado não volta a valer.
    pgPolicy("extension_tokens_revoke_own", {
      for: "update",
      to: authenticatedRole,
      using: sql`${t.userId} = ${currentUserId}`,
      withCheck: sql`${t.userId} = ${currentUserId} and ${t.revokedAt} is not null`,
    }),
  ],
);
