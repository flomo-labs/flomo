import { submitReportInputSchema } from "@/contracts/report";
import { fail, ok, type Result } from "../result";
import type { AuthenticatedUser } from "../user";
import type { ReportDeps } from "./ports";

// Denunciar um comentário ou um perfil (#795, parte da moderação #89). Regras
// em docs/regras-de-negocio.md, seção Moderação e segurança entre usuários. O
// banco decide quem pode ver o alvo e o limite; o caso de uso valida a entrada
// e traduz a resposta.

export type ReportErrorCode =
  | "INVALID_INPUT"
  | "CANNOT_REPORT_SELF"
  | "TARGET_NOT_FOUND"
  | "RATE_LIMITED"
  | "REPORT_LIMITS_NOT_CONFIGURED";

// Denunciar de novo o mesmo alvo não é erro (duplo clique). A mensagem de
// "não encontrado" é a mesma para alvo inexistente, removido, de perfil privado
// ou de quem bloqueou quem denuncia.
export async function submitReport(
  deps: ReportDeps,
  user: AuthenticatedUser,
  input: unknown,
): Promise<Result<Record<string, never>, ReportErrorCode>> {
  const parsed = submitReportInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Denúncia inválida.");
  const { targetType, targetId, reason, details } = parsed.data;
  if (targetType === "profile" && targetId === user.id) {
    return fail(
      "CANNOT_REPORT_SELF",
      "Você não pode denunciar o próprio perfil.",
    );
  }
  const outcome = await deps.reports.submit(user.id, {
    targetType,
    targetId,
    reason,
    ...(details === undefined ? {} : { details }),
  });
  switch (outcome) {
    case "ok":
      return ok({});
    case "not_found":
      return fail("TARGET_NOT_FOUND", "Não foi possível encontrar o conteúdo.");
    case "rate_limited":
      return fail(
        "RATE_LIMITED",
        "Você fez muitas denúncias em pouco tempo. Tente de novo mais tarde.",
      );
    case "limit_not_configured":
      return fail(
        "REPORT_LIMITS_NOT_CONFIGURED",
        "Denúncias indisponíveis no momento.",
      );
  }
}
