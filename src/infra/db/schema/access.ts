import {
  bigserial,
  index,
  inet,
  pgTable,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

// Registros de acesso (#90, Marco Civil, art. 15): IP, data e hora de quem
// está logado, uma linha por pessoa, IP e hora. Sem chave estrangeira: o
// registro fica mesmo com a conta excluída (ADR-003, seção 9) e é apagado
// 6 meses depois. Ninguém lê a tabela direto: só as funções da migration.
export const accessLogs = pgTable(
  "access_logs",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: uuid("user_id").notNull(),
    ip: inet("ip").notNull(),
    // Início da hora do acesso, para não repetir a linha.
    hourStart: timestamp("hour_start", { withTimezone: true }).notNull(),
    accessedAt: timestamp("accessed_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    unique("access_logs_user_ip_hour_unique").on(t.userId, t.ip, t.hourStart),
    index("access_logs_accessed_idx").on(t.accessedAt),
  ],
).enableRLS();
