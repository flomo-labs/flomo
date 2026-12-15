import { fail, ok, type Result } from "../result";
import { REAUTH_MAX_AGE_MS } from "./delete-account";
import type { ClearedHistory, HistoryRepository } from "./ports";

export type ClearHistoryErrorCode = "REAUTH_REQUIRED";

// "Apagar meu histórico": apaga biblioteca, histórico de assistido, notas,
// reações, personagens favoritos e importações da própria pessoa; mantém
// seguidores, preferências, perfil, curtidas e comentários, bloqueios,
// moderação, notificações e pesquisas recentes. Não tem volta, então exige
// entrada recente, como a exclusão da conta.
export async function clearHistory(
  deps: { history: HistoryRepository; now: () => Date },
  session: { signedInAt: Date | null },
): Promise<Result<ClearedHistory, ClearHistoryErrorCode>> {
  const { signedInAt } = session;
  if (
    !signedInAt ||
    deps.now().getTime() - signedInAt.getTime() > REAUTH_MAX_AGE_MS
  ) {
    return fail(
      "REAUTH_REQUIRED",
      "Por segurança, entre de novo na sua conta para apagar o histórico.",
    );
  }
  return ok(await deps.history.clearAll());
}
