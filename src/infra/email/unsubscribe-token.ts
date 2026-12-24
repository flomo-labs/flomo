import { createHmac, timingSafeEqual } from "node:crypto";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// O que o link desliga. Cada um tem assinatura própria, para o link de um não
// valer para o outro. "avisos" mantém a assinatura dos links já enviados.
export type UnsubscribeScope = "avisos" | "pedido-de-seguir";

export function parseUnsubscribeScope(value: unknown): UnsubscribeScope {
  return value === "pedido-de-seguir" ? value : "avisos";
}

function sign(userId: string, secret: string, scope: UnsubscribeScope): string {
  const prefix = scope === "avisos" ? "descadastrar" : `descadastrar:${scope}`;
  return createHmac("sha256", secret)
    .update(`${prefix}:${userId}`)
    .digest("base64url");
}

// Token do link de descadastro: o id da conta e uma assinatura HMAC. Sem
// validade (o link do e-mail precisa continuar funcionando) e sem dado além do
// id. Quem não tem o segredo não consegue descadastrar outra pessoa.
export function createUnsubscribeToken(
  userId: string,
  secret: string,
  scope: UnsubscribeScope = "avisos",
): string {
  return `${userId}.${sign(userId, secret, scope)}`;
}

// Devolve o id da conta se o token é válido, senão nulo.
export function readUnsubscribeToken(
  token: string,
  secret: string,
  scope: UnsubscribeScope = "avisos",
): string | null {
  const [userId, signature, ...rest] = token.split(".");
  if (!userId || !signature || rest.length > 0 || !UUID.test(userId)) {
    return null;
  }
  const given = Buffer.from(signature);
  const expected = Buffer.from(sign(userId, secret, scope));
  return given.length === expected.length && timingSafeEqual(given, expected)
    ? userId
    : null;
}
