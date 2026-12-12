import type { ReportReason, ReportTargetType } from "@/contracts/report";

export type SubmitReportRecord = {
  targetType: ReportTargetType;
  targetId: string;
  reason: ReportReason;
  details?: string;
};

// Porta das denúncias, implementada em infra/ (ADR-001). A decisão final é do
// banco (`app.report_submit`): quem pode ver o alvo e o limite por pessoa.
export interface ReportRepository {
  // `ok`: denúncia registrada (ou já existente: repetir não gasta limite).
  // `not_found`: o alvo não existe ou quem denuncia não pode vê-lo; as duas
  // causas dão a mesma resposta, para não revelar bloqueio nem perfil privado.
  // `rate_limited`: acima do limite por pessoa.
  // `limit_not_configured`: ambiente sem limite configurado (falha fechada).
  submit(
    reporterId: string,
    report: SubmitReportRecord,
  ): Promise<"ok" | "not_found" | "rate_limited" | "limit_not_configured">;
}

export type ReportDeps = { reports: ReportRepository };
