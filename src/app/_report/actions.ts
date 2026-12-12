"use server";

import { submitReport, type ReportErrorCode } from "@/domain/report/report";
import { fail, type Result } from "@/domain/result";
import { withUser } from "@/infra/db/client";
import { createReportRepository } from "@/infra/db/report-repository";
import { getCurrentUser } from "../_auth/session";

// Camada fina (ADR-004): resolve o usuário e chama o caso de uso dentro do
// `withUser` (RLS). A regra fica em domain/report/report.ts. A ação confere o
// login por conta própria: Server Actions aceitam POST direto, não só o diálogo.

export type ReportActionResult = Result<
  Record<string, never>,
  ReportErrorCode | "UNAUTHENTICATED"
>;

export async function reportContent(
  input: unknown,
): Promise<ReportActionResult> {
  const user = await getCurrentUser();
  if (!user) {
    return fail("UNAUTHENTICATED", "Sua sessão expirou. Entre de novo.");
  }
  return withUser(user.claims, (tx) =>
    submitReport(
      { reports: createReportRepository(tx) },
      { id: user.id },
      input,
    ),
  );
}
