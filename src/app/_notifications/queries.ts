import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { withUser, type JwtClaims } from "@/infra/db/client";
import { createNotificationRepository } from "@/infra/db/notification-repository";

export const unreadCountTag = (userId: string) =>
  `notifications-unread:${userId}`;

// Não lidas da pessoa (já limitada a 100), com cache de servidor de cerca de
// 60 s por pessoa (#826). Marcar como lida invalida a etiqueta na hora. Quem
// chama trata a falha (a contagem some, o app segue); aqui ela lança, para um
// erro passageiro não ficar guardado no cache.
export async function loadUnreadCountCached(
  claims: JwtClaims,
): Promise<number> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 60, expire: 300 });
  cacheTag(unreadCountTag(claims.sub));
  return withUser(claims, (tx) =>
    createNotificationRepository(tx).unreadCount(),
  );
}
