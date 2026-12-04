import {
  appVersionSchema,
  type AppVersionState,
} from "@/contracts/app-version";
import { fail, ok, type Result } from "../result";
import type { AuthenticatedUser } from "../user";
import type { AppVersionDeps } from "./ports";

// Última versão vista por conta, para o diálogo "O que há de novo" (#230,
// #231). Regras em docs/regras-de-negocio.md. A versão atual vem sempre do
// servidor (`currentVersion`, a mesma do package.json), nunca do cliente: o
// cliente não escolhe o que grava. Visitante não tem registro: a borda recusa
// antes de chegar aqui.

export type AppVersionErrorCode = "INVALID_VERSION";

function validVersion(currentVersion: unknown) {
  const parsed = appVersionSchema.safeParse(currentVersion);
  return parsed.success ? parsed.data : null;
}

const INVALID = "Versão do app indisponível.";

// Uma chamada devolve a versão atual e a última vista.
export async function getAppVersionState(
  deps: AppVersionDeps,
  user: AuthenticatedUser,
  currentVersion: unknown,
): Promise<Result<AppVersionState, AppVersionErrorCode>> {
  const version = validVersion(currentVersion);
  if (!version) return fail("INVALID_VERSION", INVALID);
  return ok({
    currentVersion: version,
    lastSeenVersion: await deps.appVersions.get(user.id),
  });
}

// Chamado quando o usuário fecha o diálogo (botão, "x", Esc ou fundo). Reabrir
// pelo ponto fixo não chama isto.
export async function markAppVersionSeen(
  deps: AppVersionDeps,
  user: AuthenticatedUser,
  currentVersion: unknown,
): Promise<Result<{ version: string }, AppVersionErrorCode>> {
  const version = validVersion(currentVersion);
  if (!version) return fail("INVALID_VERSION", INVALID);
  await deps.appVersions.markSeen(user.id, version);
  return ok({ version });
}

// Ao concluir a configuração inicial: quem está entrando agora começa com a
// versão atual como vista e não recebe o diálogo. Não mexe em registro que já
// existe.
export async function initializeAppVersionSeen(
  deps: AppVersionDeps,
  user: AuthenticatedUser,
  currentVersion: unknown,
): Promise<Result<{ version: string }, AppVersionErrorCode>> {
  const version = validVersion(currentVersion);
  if (!version) return fail("INVALID_VERSION", INVALID);
  await deps.appVersions.initialize(user.id, version);
  return ok({ version });
}
