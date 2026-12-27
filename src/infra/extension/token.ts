import { createHash, randomBytes } from "node:crypto";
import { EXTENSION_TOKEN_PREFIX } from "@/contracts/extension";
import type { ExtensionTokenFactory } from "@/domain/extension/ports";

// O token tem 256 bits aleatórios, então um SHA-256 sem sal basta para
// guardá-lo: não há o que adivinhar por dicionário.
export function hashExtensionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export const newExtensionToken: ExtensionTokenFactory = () => {
  const token = EXTENSION_TOKEN_PREFIX + randomBytes(32).toString("base64url");
  return { token, hash: hashExtensionToken(token) };
};
