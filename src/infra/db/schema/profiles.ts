import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  jsonb,
  pgPolicy,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { authenticatedRole, authUsers } from "drizzle-orm/supabase";
import type { SocialLink } from "@/contracts/profile";
import { currentUserId, ownRowsOnly } from "./rls";

// Perfil público do usuário. Nasce pelo trigger em auth.users e morre em
// cascata quando a conta é apagada (ADR-003, seções 6, 7 e 9).
export const profiles = pgTable(
  "profiles",
  {
    id: uuid("id")
      .primaryKey()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    handle: text("handle").notNull(),
    displayName: text("display_name"),
    bio: text("bio"),
    // Links de redes sociais (#630): lista de { network, username } (até 7,
    // uma por rede). O banco só confere a forma; o formato de cada nome de
    // usuário e o endereço montado ficam em `src/contracts/profile.ts`.
    socialLinks: jsonb("social_links")
      .$type<SocialLink[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    avatarUrl: text("avatar_url"),
    isPrivate: boolean("is_private").notNull().default(false),
    locale: text("locale").notNull().default("pt-BR"),
    country: text("country").notNull().default("BR"),
    timezone: text("timezone").notNull().default("America/Sao_Paulo"),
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
      "profiles_handle_format",
      sql`char_length(${t.handle}) between 5 and 20 and ${t.handle} ~ '^[a-z0-9]+([._][a-z0-9]+)*$'`,
    ),
    // Nome de exibição (até 50) e bio (até 160), Fase 1.6: sem texto vazio ou
    // só de espaços. `char_length` conta caracteres, não bytes; o contrato da
    // edição do perfil precisa contar igual. Mudar o limite exige migration.
    check(
      "profiles_display_name_length",
      sql`${t.displayName} is null or (char_length(${t.displayName}) between 1 and 50 and ${t.displayName} ~ '\\S')`,
    ),
    check(
      "profiles_bio_length",
      sql`${t.bio} is null or (char_length(${t.bio}) between 1 and 160 and ${t.bio} ~ '\\S')`,
    ),
    // Forma da lista de links (função app.social_links_valid, migration 0065).
    check(
      "profiles_social_links_valid",
      sql`app.social_links_valid(${t.socialLinks})`,
    ),
    // Só https de origem conhecida (Google e o bucket `avatars`): função
    // app.avatar_url_allowed, migration 0060 (#340).
    check(
      "profiles_avatar_url_allowed",
      sql`app.avatar_url_allowed(${t.avatarUrl})`,
    ),
    // Único ignorando os separadores: renato.silva = renato_silva = renatosilva.
    uniqueIndex("profiles_handle_normalized_key").using(
      "btree",
      sql`replace(replace(${t.handle}, '.', ''), '_', '')`,
    ),
    pgPolicy("profiles_select_public_or_own", {
      for: "select",
      to: authenticatedRole,
      using: sql`not ${t.isPrivate} or ${t.id} = ${currentUserId}`,
    }),
    // Restritiva (soma-se à policy acima com AND): quem foi bloqueado não lê a
    // linha de quem o bloqueou (#317). A função é security definer porque a
    // policy de `blocks` esconde do bloqueado a linha do bloqueio; ela vive na
    // migration 0026, escrita à mão.
    pgPolicy("profiles_select_hide_blocker", {
      as: "restrictive",
      for: "select",
      to: authenticatedRole,
      using: sql`not app.is_blocked_by(${t.id})`,
    }),
    pgPolicy("profiles_update_own", {
      for: "update",
      to: authenticatedRole,
      using: sql`${t.id} = ${currentUserId}`,
      withCheck: sql`${t.id} = ${currentUserId}`,
    }),
    // Sem policy de insert (o trigger cria) nem de delete (cascata).
  ],
);

// Última versão do app que a conta viu no diálogo "O que há de novo" (#231).
// Tabela própria, e não coluna em `profiles`, porque o perfil público é lido
// por outras contas e este registro é só do dono. Uma linha por conta, criada
// ao concluir a configuração inicial (a versão atual entra como vista, para a
// conta nova não ver o diálogo) ou ao fechar o diálogo pela primeira vez. Sem
// linha = nunca viu nenhuma versão. `version` é `X.Y.Z` do package.json, com
// sufixo de pré-lançamento opcional; a ordem usa só os três números e o gatilho
// `app_version_seen_keep_newest` impede o registro de voltar para uma versão
// menor (rollback de deploy). Morre em cascata com o perfil (ADR-003, seção 9);
// RLS: só o dono lê e escreve a própria linha.
export const appVersionSeen = pgTable(
  "app_version_seen",
  {
    userId: uuid("user_id")
      .primaryKey()
      .references(() => profiles.id, { onDelete: "cascade" }),
    version: text("version").notNull(),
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
      "app_version_seen_version_format",
      sql`${t.version} ~ '^[0-9]{1,6}\\.[0-9]{1,6}\\.[0-9]{1,6}(-[0-9A-Za-z.-]{1,30})?$'`,
    ),
    ownRowsOnly("app_version_seen", t.userId),
  ],
);
