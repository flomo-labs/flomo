import { isIP } from "node:net";
import * as Sentry from "@sentry/nextjs";
import { createAccessLogRepository } from "@/infra/db/access-log-repository";
import { type JwtClaims, withUser } from "@/infra/db/client";

// O banco já guarda uma linha por IP e hora. Este conjunto só evita ir até ele
// a cada requisição da mesma instância.
const seen = new Set<string>();
const MAX_KEYS = 5000;

// Atrás da Vercel o cabeçalho com o IP é preenchido por ela, não pelo cliente.
// Sem IP válido (ambiente local) não há o que registrar.
export function requestIp(headers: Headers): string | null {
  const ip = (
    headers.get("x-real-ip") ?? headers.get("x-forwarded-for")?.split(",")[0]
  )?.trim();
  return ip && isIP(ip) ? ip : null;
}

// Nunca derruba a requisição: a falha vai para o Sentry e a próxima tenta de
// novo.
export async function recordAccess(
  claims: JwtClaims,
  headers: Headers,
  now = new Date(),
): Promise<void> {
  const ip = requestIp(headers);
  if (!ip) return;
  const key = `${claims.sub}|${ip}|${now.toISOString().slice(0, 13)}`;
  if (seen.has(key)) return;
  if (seen.size >= MAX_KEYS) seen.clear();
  seen.add(key);
  try {
    await withUser(claims, (tx) => createAccessLogRepository(tx).record(ip));
  } catch (error) {
    seen.delete(key);
    Sentry.captureException(error);
  }
}
