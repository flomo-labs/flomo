import { sql } from "drizzle-orm";
import type { AccessLogRepository } from "@/domain/account/access-log";
import { getDb, type Tx } from "./client";

// Roda dentro do `withUser`: a função do banco usa o usuário da sessão.
export function createAccessLogRepository(tx: Tx): AccessLogRepository {
  return {
    async record(ip) {
      await tx.execute(sql`select app.record_access(${ip}::inet)`);
    },
  };
}

// Apaga os registros vencidos e devolve quantos. Sem usuário (rotina diária).
export async function purgeAccessLogs(): Promise<number> {
  const rows = await getDb().execute<{ deleted: number }>(
    sql`select app.purge_access_logs() as deleted`,
  );
  return Array.from(rows)[0]?.deleted ?? 0;
}
