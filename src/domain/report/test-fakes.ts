import type { ReportDeps, SubmitReportRecord } from "./ports";

// Denúncias em memória para os testes de domínio (sem banco). `visible` diz o
// que cada pessoa enxerga; fora dele, o alvo é "não encontrado".
export function createFakeReports(world: {
  visible: (reporterId: string, report: SubmitReportRecord) => boolean;
  maxReports?: number;
  limitConfigured?: boolean;
}) {
  const rows: (SubmitReportRecord & { reporterId: string })[] = [];

  const deps: ReportDeps = {
    reports: {
      async submit(reporterId, report) {
        if (
          rows.some(
            (r) =>
              r.reporterId === reporterId &&
              r.targetType === report.targetType &&
              r.targetId === report.targetId,
          )
        ) {
          return "ok";
        }
        if (world.limitConfigured === false) return "limit_not_configured";
        if (
          rows.filter((r) => r.reporterId === reporterId).length >=
          (world.maxReports ?? Infinity)
        ) {
          return "rate_limited";
        }
        if (!world.visible(reporterId, report)) return "not_found";
        rows.push({ reporterId, ...report });
        return "ok";
      },
    },
  };
  return { deps, rows };
}
