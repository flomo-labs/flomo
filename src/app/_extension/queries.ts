import "server-only";
import type { ExtensionToken } from "@/domain/extension/ports";
import { withUser } from "@/infra/db/client";
import { createExtensionTokenRepository } from "@/infra/db/extension-token-repository";
import type { CurrentUser } from "../_auth/session";

// Tokens da pessoa, do mais novo ao mais antigo, para a tela (#1068).
export function loadExtensionTokens(
  user: CurrentUser,
): Promise<ExtensionToken[]> {
  return withUser(user.claims, (tx) =>
    createExtensionTokenRepository(tx).list(user.id),
  );
}
