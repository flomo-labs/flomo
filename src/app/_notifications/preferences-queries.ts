import "server-only";
import { getNotificationPreferences } from "@/domain/notification/preferences";
import { withUser } from "@/infra/db/client";
import { createNotificationRepository } from "@/infra/db/notification-repository";
import type { CurrentUser } from "../_auth/session";

// Leitura para Configurações > Notificações (a escrita fica em
// preferences-actions.ts).
export function loadNotificationPreferences(user: CurrentUser) {
  return withUser(user.claims, (tx) =>
    getNotificationPreferences({
      notifications: createNotificationRepository(tx),
    }),
  );
}
