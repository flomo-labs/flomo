"use server";

import {
  createExtensionToken,
  type CreatedExtensionToken,
  revokeExtensionToken,
} from "@/domain/extension/tokens";
import { fail, type Result } from "@/domain/result";
import { withUser } from "@/infra/db/client";
import { createExtensionTokenRepository } from "@/infra/db/extension-token-repository";
import { newExtensionToken } from "@/infra/extension/token";
import { getCurrentUser } from "../_auth/session";

// Criar e revogar os tokens da extensão (#225). A tela fica na #1068. Cada
// ação confere o login por conta própria.

const EXPIRED = "Sua sessão expirou. Entre de novo.";

export async function createToken(
  input: unknown,
): Promise<Result<CreatedExtensionToken, "INVALID_INPUT" | "UNAUTHENTICATED">> {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHENTICATED", EXPIRED);
  return withUser(user.claims, (tx) =>
    createExtensionToken(
      {
        tokens: createExtensionTokenRepository(tx),
        newToken: newExtensionToken,
      },
      user,
      input,
    ),
  );
}

export async function revokeToken(
  input: unknown,
): Promise<
  Result<
    { revoked: true },
    "INVALID_INPUT" | "TOKEN_NOT_FOUND" | "UNAUTHENTICATED"
  >
> {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHENTICATED", EXPIRED);
  return withUser(user.claims, (tx) =>
    revokeExtensionToken(
      { tokens: createExtensionTokenRepository(tx), now: () => new Date() },
      user,
      input,
    ),
  );
}
