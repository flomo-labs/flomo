import { sql } from "drizzle-orm";
import {
  check,
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import {
  CHARACTER_MAX_LENGTH,
  PERSON_NAME_MAX_LENGTH,
  REACTIONS,
} from "@/contracts/reaction";
import { episodes, titles } from "./catalog";
import { inList } from "./in-list";
import { profiles } from "./profiles";
import { ownRowsOnly } from "./rls";

// Reações e voto no personagem favorito (#614, decisões da #559). Só quem
// marcou o item como visto reage ou vota (regra no caso de uso, como a
// nota); `episode_id` nulo = filme. Mesmas convenções de `ratings`: dados do
// usuário morrem em cascata com o perfil, o catálogo usa `restrict` e um
// trigger (migration 0053) acerta `title_id` pelo episódio. Desmarcar o item
// como visto apaga as reações e o voto dele (triggers da 0053).
//
// RLS: cada usuário só lê e escreve as próprias linhas. As contagens de todos
// saem de funções que devolvem só agregados (`app.item_reaction_counts` e
// `app.item_character_vote_counts`).

// Quantas reações quiser por item: uma linha por reação.
export const itemReactions = pgTable(
  "item_reactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    titleId: uuid("title_id")
      .notNull()
      .references(() => titles.id, { onDelete: "restrict" }),
    episodeId: uuid("episode_id").references(() => episodes.id, {
      onDelete: "restrict",
    }),
    reaction: text("reaction").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check("item_reactions_reaction", inList(t.reaction, REACTIONS)),
    // Cada reação uma vez por filme e por episódio (índices parciais, porque
    // `episode_id` nulo nunca conflita num índice único comum).
    uniqueIndex("item_reactions_user_movie_uidx")
      .on(t.userId, t.titleId, t.reaction)
      .where(sql`${t.episodeId} is null`),
    uniqueIndex("item_reactions_user_episode_uidx")
      .on(t.userId, t.episodeId, t.reaction)
      .where(sql`${t.episodeId} is not null`),
    // Contagens do episódio e do filme.
    index("item_reactions_episode_idx")
      .on(t.episodeId, t.reaction)
      .where(sql`${t.episodeId} is not null`),
    index("item_reactions_movie_idx")
      .on(t.titleId, t.reaction)
      .where(sql`${t.episodeId} is null`),
    ownRowsOnly("item_reactions", t.userId),
  ],
);

// Um voto por usuário e item, que pode ser trocado ou apagado.
export const characterVotes = pgTable(
  "character_votes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    titleId: uuid("title_id")
      .notNull()
      .references(() => titles.id, { onDelete: "restrict" }),
    episodeId: uuid("episode_id").references(() => episodes.id, {
      onDelete: "restrict",
    }),
    // Id da pessoa do elenco no provedor (TMDB), como texto.
    personId: text("person_id").notNull(),
    personName: text("person_name").notNull(),
    character: text("character"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    // Mantido pelo trigger app.set_updated_at.
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check("character_votes_person_id", sql`${t.personId} ~ '^[0-9]{1,12}$'`),
    check(
      "character_votes_person_name",
      sql`char_length(${t.personName}) between 1 and ${sql.raw(String(PERSON_NAME_MAX_LENGTH))}`,
    ),
    check(
      "character_votes_character",
      sql`${t.character} is null or char_length(${t.character}) between 1 and ${sql.raw(String(CHARACTER_MAX_LENGTH))}`,
    ),
    uniqueIndex("character_votes_user_movie_uidx")
      .on(t.userId, t.titleId)
      .where(sql`${t.episodeId} is null`),
    uniqueIndex("character_votes_user_episode_uidx")
      .on(t.userId, t.episodeId)
      .where(sql`${t.episodeId} is not null`),
    index("character_votes_episode_idx")
      .on(t.episodeId, t.personId)
      .where(sql`${t.episodeId} is not null`),
    index("character_votes_movie_idx")
      .on(t.titleId, t.personId)
      .where(sql`${t.episodeId} is null`),
    // Atividade dos amigos (#722): votos recentes de quem a pessoa segue.
    index("character_votes_user_created_idx").on(t.userId, t.createdAt.desc()),
    ownRowsOnly("character_votes", t.userId),
  ],
);
