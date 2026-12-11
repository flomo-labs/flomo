import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  pgTable,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { profiles } from "./profiles";
import { ownRowsOnly } from "./rls";

// Privacidade da atividade dos amigos (#719, ADR-005) e data de nascimento.
// Uma linha por pessoa, criada quando ela informa a data ou muda um
// interruptor. Só o dono lê e grava a própria linha (RLS); a data de
// nascimento nunca sai daqui para outras pessoas: o que outras funções do
// banco usam é o resultado (`app.activity_sharing_of`, migration 0054).
//
// Interruptor nulo = "padrão": ligado para quem tem 18 anos ou mais, desligado
// para menores e para quem não informou a data. Ligar ou desligar grava
// verdadeiro ou falso e vale a partir daí, também para o que já foi
// registrado (a regra é aplicada na leitura).
export const accountPrivacy = pgTable(
  "account_privacy",
  {
    userId: uuid("user_id")
      .primaryKey()
      .references(() => profiles.id, { onDelete: "cascade" }),
    birthDate: date("birth_date"),
    shareWatched: boolean("share_watched"),
    shareRatings: boolean("share_ratings"),
    shareLikes: boolean("share_likes"),
    shareComments: boolean("share_comments"),
    // Biblioteca no perfil (#759, épica #758). Nulo = padrão: aberta a quem
    // pode ver o perfil só para quem tem 18 anos ou mais; fechada para menores
    // e para quem não informou a data. As notas na biblioteca começam
    // desligadas. O que outras pessoas veem é o resultado de
    // `app.library_access` (migrations 0063 e 0066), nunca estas colunas.
    libraryOpen: boolean("library_open"),
    libraryShowRatings: boolean("library_show_ratings"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    // Datas futuras ficam a cargo do caso de uso (o CHECK não pode usar
    // `current_date`, que não é imutável).
    check(
      "account_privacy_birth_date",
      sql`${t.birthDate} is null or ${t.birthDate} >= date '1900-01-01'`,
    ),
    ownRowsOnly("account_privacy", t.userId),
  ],
);
