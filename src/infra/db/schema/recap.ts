import { sql } from "drizzle-orm";
import {
  check,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { profiles } from "./profiles";

// Time do Rewatch de cada conta e ano (#1030), para a insígnia nas medalhas do
// perfil. Vale o último visto na temporada. O cliente não tem acesso direto: só
// `app.record_rewatch_team` grava e só `app.profile_medals` lê (as duas na
// migration que cria a tabela). `team` é o id do perfil de espectador; a lista
// fica em `src/domain/recap/profile.ts`, para mudar sem migration. Morre em
// cascata com o perfil.
export const rewatchTeams = pgTable(
  "rewatch_teams",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    year: integer("year").notNull(),
    team: text("team").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.year] }),
    check("rewatch_teams_year_valid", sql`${t.year} >= 2026`),
    check("rewatch_teams_team_format", sql`${t.team} ~ '^[a-z-]{1,30}$'`),
  ],
).enableRLS();
