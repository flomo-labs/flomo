import { sql } from "drizzle-orm";
import type { HistoryRepository } from "@/domain/account/ports";
import type { Tx } from "./client";

// Roda dentro do `withUser`. A função do banco age só sobre o usuário da
// sessão e apaga tudo numa operação atômica (migration 0081).
export function createHistoryRepository(tx: Tx): HistoryRepository {
  return {
    async clearAll() {
      const rows = await tx.execute<{
        titles: number;
        watched: number;
        ratings: number;
        reactions: number;
        character_votes: number;
        imports: number;
      }>(sql`select * from app.clear_my_history()`);
      const r = rows[0];
      return {
        titles: r.titles,
        watched: r.watched,
        ratings: r.ratings,
        reactions: r.reactions,
        characterVotes: r.character_votes,
        imports: r.imports,
      };
    },
  };
}
