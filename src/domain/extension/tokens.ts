import {
  createExtensionTokenInputSchema,
  revokeExtensionTokenInputSchema,
} from "@/contracts/extension";
import { fail, ok, type Result } from "../result";
import type { AuthenticatedUser } from "../user";
import type { ExtensionTokenFactory, ExtensionTokenRepository } from "./ports";

export type CreatedExtensionToken = {
  id: string;
  // Só aparece aqui: o banco guarda o hash.
  token: string;
};

export async function createExtensionToken(
  deps: {
    tokens: ExtensionTokenRepository;
    newToken: ExtensionTokenFactory;
  },
  user: AuthenticatedUser,
  input: unknown,
): Promise<Result<CreatedExtensionToken, "INVALID_INPUT">> {
  const parsed = createExtensionTokenInputSchema.safeParse(input);
  if (!parsed.success) {
    return fail("INVALID_INPUT", parsed.error.issues[0].message);
  }
  const { token, hash } = deps.newToken();
  const id = await deps.tokens.create(user.id, parsed.data.name, hash);
  return ok({ id, token });
}

export async function revokeExtensionToken(
  deps: { tokens: ExtensionTokenRepository; now: () => Date },
  user: AuthenticatedUser,
  input: unknown,
): Promise<Result<{ revoked: true }, "INVALID_INPUT" | "TOKEN_NOT_FOUND">> {
  const parsed = revokeExtensionTokenInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Dados inválidos.");
  const revoked = await deps.tokens.revoke(
    user.id,
    parsed.data.tokenId,
    deps.now(),
  );
  return revoked
    ? ok({ revoked: true as const })
    : fail("TOKEN_NOT_FOUND", "Token não encontrado.");
}
