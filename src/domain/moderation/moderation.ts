import { z } from "zod";
import {
  clearProfileInputSchema,
  contestReviewInputSchema,
  contestSubmitInputSchema,
  moderateReportInputSchema,
} from "@/contracts/moderation";
import type { AvatarStorage } from "../profile/ports";
import { fail, ok, type Result } from "../result";
import type {
  ModerationDeps,
  ModerationNotice,
  NoticeSummary,
  OpenContest,
  QueuedReport,
} from "./ports";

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

const PROFILE_ERRORS = {
  forbidden: ["FORBIDDEN", MESSAGES.FORBIDDEN],
  not_found: ["NOT_FOUND", MESSAGES.NOT_FOUND],
  already_handled: ["ALREADY_HANDLED", MESSAGES.ALREADY_HANDLED],
  self: ["CANNOT_MODERATE_SELF", MESSAGES.CANNOT_MODERATE_SELF],
  protected: ["PROTECTED_TARGET", MESSAGES.PROTECTED_TARGET],
  not_applicable: ["NOT_APPLICABLE", MESSAGES.NOT_APPLICABLE],
  target_gone: [
    "TARGET_GONE",
    "O perfil denunciado já não existe; dispense a denúncia.",
  ],
  nothing_to_clear: ["CONFLICT", "Os campos escolhidos já estão vazios."],
} as const;

// Limpa conteúdo ofensivo do perfil denunciado (#817). Devolve o dono do
// perfil quando a foto saiu, para o arquivo ser apagado depois que a
// transação for confirmada (`removeModeratedAvatar`).
export async function clearReportedProfile(
  deps: ModerationDeps,
  input: unknown,
): Promise<Result<{ avatarOwnerId: string | null }, ModerationErrorCode>> {
  const parsed = clearProfileInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Ação inválida.");
  const { reportId, fields, reason } = parsed.data;
  const { outcome, targetUserId } = await deps.moderation.clearProfile(
    reportId,
    fields,
    reason,
  );
  if (outcome !== "ok") {
    const [code, message] = PROFILE_ERRORS[outcome];
    return fail(code, message);
  }
  return ok({
    avatarOwnerId: fields.includes("avatar") ? targetUserId : null,
  });
}

// Apaga o arquivo da foto tirada pela moderação. A limpeza do perfil já está
// gravada, então uma falha não a desfaz: devolve o erro para ser registrado.
export async function removeModeratedAvatar(
  avatars: AvatarStorage,
  userId: string,
): Promise<{ removed: true } | { removed: false; error: unknown }> {
  try {
    await avatars.removeAll(userId);
    return { removed: true };
  } catch (error) {
    return { removed: false, error };
  }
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

// Aviso e contestação (#799). Regras em docs/regras-de-negocio.md.

export type ContestErrorCode =
  | "INVALID_INPUT"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "ALREADY_CONTESTED"
  | "ALREADY_REVIEWED"
  | "SAME_ACTOR"
  | "CANNOT_MODERATE_SELF"
  | "PROTECTED_TARGET"
  | "BAN_REQUIRES_ADMIN";

export async function listMyNotices(
  deps: ModerationDeps,
): Promise<ModerationNotice[]> {
  return deps.moderation.listMyNotices();
}

export async function getNoticeSummary(
  deps: ModerationDeps,
): Promise<NoticeSummary> {
  return deps.moderation.noticeSummary();
}

export async function markNoticesSeen(deps: ModerationDeps): Promise<void> {
  await deps.moderation.markNoticesSeen();
}

export async function submitContest(
  deps: ModerationDeps,
  input: unknown,
): Promise<Result<Record<string, never>, ContestErrorCode>> {
  const parsed = contestSubmitInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Escreva a sua mensagem.");
  const outcome = await deps.moderation.submitContest(
    parsed.data.actionId,
    parsed.data.message,
  );
  if (outcome === "ok") return ok({});
  return outcome === "already_contested"
    ? fail("ALREADY_CONTESTED", "Você já contestou esta ação.")
    : fail("NOT_FOUND", "Aviso não encontrado.");
}

export async function loadOpenContests(
  deps: ModerationDeps,
  limit = 50,
): Promise<Result<{ contests: OpenContest[] }, "INVALID_INPUT" | "FORBIDDEN">> {
  const parsed = limitSchema.safeParse(limit);
  if (!parsed.success) return fail("INVALID_INPUT", "Limite inválido.");
  const contests = await deps.moderation.listOpenContests(parsed.data);
  if (contests === "forbidden") return fail("FORBIDDEN", MESSAGES.FORBIDDEN);
  return ok({ contests });
}

const CONTEST_REVIEW_ERRORS = {
  forbidden: ["FORBIDDEN", "Você não tem permissão para isto."],
  not_found: ["NOT_FOUND", "Contestação não encontrada."],
  already_reviewed: ["ALREADY_REVIEWED", "Esta contestação já foi decidida."],
  same_actor: [
    "SAME_ACTOR",
    "Quem agiu na ação original não decide a contestação.",
  ],
  self: ["CANNOT_MODERATE_SELF", "Ninguém decide a própria contestação."],
  protected: [
    "PROTECTED_TARGET",
    "Só quem administra decide sobre quem administra.",
  ],
  ban_requires_admin: [
    "BAN_REQUIRES_ADMIN",
    "Só quem administra decide sobre banimento.",
  ],
} as const;

export async function reviewContest(
  deps: ModerationDeps,
  input: unknown,
): Promise<Result<Record<string, never>, ContestErrorCode>> {
  const parsed = contestReviewInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Decisão inválida.");
  const { contestId, decision, reason } = parsed.data;
  const outcome = await deps.moderation.reviewContest(
    contestId,
    decision,
    reason,
  );
  if (outcome === "ok") return ok({});
  const [code, message] = CONTEST_REVIEW_ERRORS[outcome];
  return fail(code, message);
}
