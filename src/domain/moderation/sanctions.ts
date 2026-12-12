import { z } from "zod";
import {
  sanctionApplyInputSchema,
  sanctionLiftInputSchema,
} from "@/contracts/moderation";
import { fail, ok, type Result } from "../result";
import type {
  ApplySanctionOutcome,
  LiftSanctionOutcome,
  ModerationDeps,
  MyRestriction,
  OpenSanctionContest,
  SanctionHistoryItem,
  SanctionNotice,
} from "./ports";

// Sanções sobre a conta (#801, parte da moderação #89): advertir, suspender e
// banir. Regras em docs/regras-de-negocio.md. O banco decide permissão
// (`sanctions`), banimento só por admin, autoajuda e proteção de admin; o caso
// de uso valida a entrada e traduz a resposta.

export type SanctionErrorCode =
  | "INVALID_INPUT"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CANNOT_MODERATE_SELF"
  | "PROTECTED_TARGET"
  | "BAN_REQUIRES_ADMIN"
  | "ALREADY_BANNED"
  | "REPORT_NOT_FOUND"
  | "ALREADY_HANDLED"
  | "REPORT_MISMATCH"
  | "ALREADY_LIFTED";

const FORBIDDEN_MESSAGE = "Você não tem permissão para isto.";
const PROTECTED_MESSAGE = "Só quem administra age sobre quem administra.";
const BAN_MESSAGE = "Só quem administra aplica ou desfaz banimento.";

const APPLY_ERRORS: Record<
  Exclude<ApplySanctionOutcome, "ok">,
  [Exclude<SanctionErrorCode, "INVALID_INPUT" | "ALREADY_LIFTED">, string]
> = {
  forbidden: ["FORBIDDEN", FORBIDDEN_MESSAGE],
  self: ["CANNOT_MODERATE_SELF", "Ninguém sanciona a si mesmo."],
  protected: ["PROTECTED_TARGET", PROTECTED_MESSAGE],
  ban_requires_admin: ["BAN_REQUIRES_ADMIN", BAN_MESSAGE],
  not_found: ["NOT_FOUND", "Pessoa não encontrada."],
  already_banned: ["ALREADY_BANNED", "Esta pessoa já está banida."],
  report_not_found: ["REPORT_NOT_FOUND", "Denúncia não encontrada."],
  already_handled: ["ALREADY_HANDLED", "Esta denúncia já foi tratada."],
  report_mismatch: ["REPORT_MISMATCH", "A denúncia não é sobre esta pessoa."],
};

export async function applySanction(
  deps: ModerationDeps,
  input: unknown,
): Promise<Result<Record<string, never>, SanctionErrorCode>> {
  const parsed = sanctionApplyInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Sanção inválida.");
  const { userId, kind, days, reportId, reason } = parsed.data;
  const outcome = await deps.moderation.applySanction({
    userId,
    kind,
    days: days ?? null,
    reason,
    reportId: reportId ?? null,
  });
  if (outcome === "ok") return ok({});
  const [code, message] = APPLY_ERRORS[outcome];
  return fail(code, message);
}

const LIFT_ERRORS: Record<
  Exclude<LiftSanctionOutcome, "ok">,
  [Exclude<SanctionErrorCode, "INVALID_INPUT">, string]
> = {
  forbidden: ["FORBIDDEN", FORBIDDEN_MESSAGE],
  not_found: ["NOT_FOUND", "Sanção não encontrada."],
  already_lifted: ["ALREADY_LIFTED", "Esta sanção já foi desfeita."],
  self: ["CANNOT_MODERATE_SELF", "Ninguém desfaz a própria sanção."],
  protected: ["PROTECTED_TARGET", PROTECTED_MESSAGE],
  ban_requires_admin: ["BAN_REQUIRES_ADMIN", BAN_MESSAGE],
};

export async function liftSanction(
  deps: ModerationDeps,
  input: unknown,
): Promise<Result<Record<string, never>, SanctionErrorCode>> {
  const parsed = sanctionLiftInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Escreva o motivo.");
  const outcome = await deps.moderation.liftSanction(
    parsed.data.sanctionId,
    parsed.data.reason,
  );
  if (outcome === "ok") return ok({});
  const [code, message] = LIFT_ERRORS[outcome];
  return fail(code, message);
}

export async function loadSanctionHistory(
  deps: ModerationDeps,
  userId: string,
): Promise<
  Result<{ history: SanctionHistoryItem[] }, "INVALID_INPUT" | "FORBIDDEN">
> {
  if (!z.uuid().safeParse(userId).success) {
    return fail("INVALID_INPUT", "Pessoa inválida.");
  }
  const history = await deps.moderation.sanctionHistory(userId);
  if (history === "forbidden") return fail("FORBIDDEN", FORBIDDEN_MESSAGE);
  return ok({ history });
}

export async function getMyRestriction(
  deps: ModerationDeps,
): Promise<MyRestriction> {
  return deps.moderation.myRestriction();
}

export async function listMySanctionNotices(
  deps: ModerationDeps,
): Promise<SanctionNotice[]> {
  return deps.moderation.listMySanctionNotices();
}

const limitSchema = z.number().int().min(1).max(100);

export async function loadOpenSanctionContests(
  deps: ModerationDeps,
  limit = 50,
): Promise<
  Result<{ contests: OpenSanctionContest[] }, "INVALID_INPUT" | "FORBIDDEN">
> {
  const parsed = limitSchema.safeParse(limit);
  if (!parsed.success) return fail("INVALID_INPUT", "Limite inválido.");
  const contests = await deps.moderation.listOpenSanctionContests(parsed.data);
  if (contests === "forbidden") return fail("FORBIDDEN", FORBIDDEN_MESSAGE);
  return ok({ contests });
}
