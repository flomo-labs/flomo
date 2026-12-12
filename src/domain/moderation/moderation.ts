import { z } from "zod";
import { moderateReportInputSchema } from "@/contracts/moderation";
import { fail, ok, type Result } from "../result";
import type { ModerationDeps, QueuedReport } from "./ports";

// Ações do moderador sobre denúncias (#797, parte da moderação #89). Regras em
// docs/regras-de-negocio.md, seção Moderação e segurança entre usuários. O
// banco decide (permissão `reports`, autoajuda, proteção de admin e
// auditoria); o caso de uso valida a entrada e traduz a resposta.

export type ModerationErrorCode =
  | "INVALID_INPUT"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "ALREADY_HANDLED"
  | "CANNOT_MODERATE_SELF"
  | "PROTECTED_TARGET"
  | "NOT_APPLICABLE"
  | "TARGET_GONE"
  | "CONFLICT";

const MESSAGES: Record<
  Exclude<ModerationErrorCode, "INVALID_INPUT">,
  string
> = {
  FORBIDDEN: "Você não tem permissão para isto.",
  NOT_FOUND: "Denúncia não encontrada.",
  ALREADY_HANDLED: "Esta denúncia já foi tratada.",
  CANNOT_MODERATE_SELF: "Ninguém modera a si mesmo.",
  PROTECTED_TARGET: "Só quem administra age sobre quem administra.",
  NOT_APPLICABLE: "Esta ação não vale para este tipo de denúncia.",
  TARGET_GONE: "O conteúdo denunciado já não existe; dispense a denúncia.",
  CONFLICT: "O conteúdo já foi removido.",
};

const CODES = {
  forbidden: "FORBIDDEN",
  not_found: "NOT_FOUND",
  already_handled: "ALREADY_HANDLED",
  self: "CANNOT_MODERATE_SELF",
  protected: "PROTECTED_TARGET",
  not_applicable: "NOT_APPLICABLE",
  target_gone: "TARGET_GONE",
  conflict: "CONFLICT",
} as const;

export async function actOnReport(
  deps: ModerationDeps,
  input: unknown,
): Promise<Result<Record<string, never>, ModerationErrorCode>> {
  const parsed = moderateReportInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Ação inválida.");
  const { reportId, action, reason } = parsed.data;
  const outcome = await deps.moderation.act(reportId, action, reason);
  if (outcome === "ok") return ok({});
  const code = CODES[outcome];
  return fail(code, MESSAGES[code]);
}

const limitSchema = z.number().int().min(1).max(100);

export async function loadReportQueue(
  deps: ModerationDeps,
  limit = 50,
): Promise<Result<{ reports: QueuedReport[] }, "INVALID_INPUT" | "FORBIDDEN">> {
  const parsed = limitSchema.safeParse(limit);
  if (!parsed.success) return fail("INVALID_INPUT", "Limite inválido.");
  const reports = await deps.moderation.listOpenReports(parsed.data);
  if (reports === "forbidden") return fail("FORBIDDEN", MESSAGES.FORBIDDEN);
  return ok({ reports });
}
