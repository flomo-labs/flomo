import { sql } from "drizzle-orm";
import type { ReportRepository } from "@/domain/report/ports";
import type { Tx } from "./client";

// Códigos de app.report_submit (migration 0069).
const REPORT_RATE_LIMITED = "RP001";
const REPORT_LIMIT_NOT_CONFIGURED = "RP002";

// O código do Postgres vem em `cause` (erro do Drizzle) ou no próprio erro.
function pgCode(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  const e = error as { code?: unknown; cause?: { code?: unknown } };
  const code = e.cause?.code ?? e.code;
  return typeof code === "string" ? code : undefined;
}

// Roda dentro do `withUser`: o banco só grava pela função `app.report_submit`
// (security definer), em nome de quem está logado; o `reporterId` do caso de
// uso é o mesmo usuário e a função não o recebe.
export function createReportRepository(tx: Tx): ReportRepository {
  return {
    async submit(_reporterId, report) {
      try {
        // Savepoint: o erro do limite não pode abortar a transação inteira.
        const rows = await tx.transaction((sp) =>
          sp.execute<{ ok: boolean }>(
            sql`select app.report_submit(${report.targetType}, ${report.targetId}::uuid, ${report.reason}, ${report.details ?? null}) as ok`,
          ),
        );
        return rows[0]?.ok === true ? "ok" : "not_found";
      } catch (error) {
        const code = pgCode(error);
        if (code === REPORT_RATE_LIMITED) return "rate_limited";
        if (code === REPORT_LIMIT_NOT_CONFIGURED) return "limit_not_configured";
        throw error;
      }
    },
  };
}
