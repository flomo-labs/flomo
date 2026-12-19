import "server-only";
import { fail } from "@/domain/result";
import type { CurrentUser } from "../_auth/session";
import { loadMyRestriction } from "./queries";

// Conta suspensa ou banida (#814): o banco recusa as escritas restritas com o
// SQLSTATE SN001 (migration 0073, #801). Este módulo traduz a recusa na
// mensagem "Sua conta está suspensa até {data}" em vez do erro genérico.
export const ACCOUNT_RESTRICTED = "ACCOUNT_RESTRICTED" as const;

// O driver embrulha o erro do Postgres, então o código pode estar no próprio
// erro ou em qualquer `cause` da cadeia.
export function isRestrictionError(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current; depth += 1) {
    if (
      typeof current === "object" &&
      (current as { code?: unknown }).code === "SN001"
    ) {
      return true;
    }
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}

const dateFormat = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});

export function restrictionMessage(
  restriction: { kind: "suspended" | "banned"; endsAt: Date | null } | null,
): string {
  if (restriction?.kind === "banned") return "Sua conta foi banida.";
  if (restriction?.endsAt) {
    return `Sua conta está suspensa até ${dateFormat.format(restriction.endsAt)}.`;
  }
  return "Sua conta está suspensa.";
}

// Roda a escrita; se o banco recusar por restrição, devolve a falha
// `ACCOUNT_RESTRICTED` com a data do fim da suspensão. Outros erros seguem.
export async function guardRestriction<R>(
  user: CurrentUser,
  write: () => Promise<R>,
) {
  try {
    return await write();
  } catch (error) {
    if (!isRestrictionError(error)) throw error;
    const restriction = await loadMyRestriction(user).catch(() => null);
    return fail(ACCOUNT_RESTRICTED, restrictionMessage(restriction));
  }
}
