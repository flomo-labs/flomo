"use server";

import { updateTag } from "next/cache";
import { getTranslations } from "next-intl/server";
import {
  markNotificationReadInputSchema,
  notificationCursorSchema,
} from "@/contracts/notification";
import { withUser } from "@/infra/db/client";
import { createFollowRepository } from "@/infra/db/follow-repository";
import { createNotificationRepository } from "@/infra/db/notification-repository";
import { getCurrentUser } from "../_auth/session";
import { profilePath } from "../_profile/queries";
import { loadUnreadCountCached, unreadCountTag } from "./queries";
import {
  actorDisplayName,
  notificationHref,
  notificationTextKey,
  type NotificationPageView,
} from "./view";

export type NotificationsResult =
  | { ok: true; page: NotificationPageView }
  | { ok: false };

// Uma página da central (#826). Só roda quando a pessoa abre o painel ou a
// página, ou pede mais (sem polling). Abrir não marca nada como lida.
export async function loadNotificationsAction(
  after: { createdAt: string; id: string } | null,
): Promise<NotificationsResult> {
  const cursor = notificationCursorSchema.nullable().safeParse(after);
  if (!cursor.success) return { ok: false };
  const user = await getCurrentUser();
  if (!user) return { ok: false };
  try {
    const { page, targets, ideas, pending } = await withUser(
      user.claims,
      async (tx) => {
        const page = await createNotificationRepository(tx).list(
          cursor.data ?? undefined,
        );
        const targets = await createNotificationRepository(tx).commentTargets(
          page.items
            .filter((n) => n.type === "comment_like" && n.targetId)
            .map((n) => n.targetId as string),
        );
        const ideas = await createNotificationRepository(tx).ideaTargets(
          page.items
            .filter((n) => n.type === "idea_status" && n.targetId)
            .map((n) => n.targetId as string),
        );
        const hasRequest = page.items.some((n) => n.type === "follow_request");
        const pending = hasRequest
          ? new Set(
              (await createFollowRepository(tx).listPending(user.id)).map(
                (r) => r.followerId,
              ),
            )
          : new Set<string>();
        return { page, targets, ideas, pending };
      },
    );
    const t = await getTranslations("Notificacoes.types");
    return {
      ok: true,
      page: {
        items: page.items.map((n) => {
          const idea = n.targetId ? ideas.get(n.targetId) : undefined;
          const key = notificationTextKey(n, idea);
          return {
            id: n.id,
            type: n.type,
            actorName: actorDisplayName(n.actor),
            actorHandle: n.actor?.handle ?? null,
            actorAvatarUrl: n.actor?.avatarUrl ?? null,
            text: t(key, {
              count: Math.max(n.actorCount - 1, 0),
              title: idea?.title ?? "",
              reason: idea?.declineReason ?? "",
              target: idea?.mergedIntoTitle ?? "",
            }),
            href: notificationHref(n, targets, profilePath),
            followRequesterId:
              n.type === "follow_request" &&
              n.actor &&
              n.readAt === null &&
              pending.has(n.actor.id)
                ? n.actor.id
                : null,
            createdAt: n.createdAt.toISOString(),
            read: n.readAt !== null,
          };
        }),
        nextCursor: page.nextCursor
          ? {
              createdAt: page.nextCursor.createdAt.toISOString(),
              id: page.nextCursor.id,
            }
          : null,
      },
    };
  } catch (error) {
    console.error("Falha ao ler as notificações:", error);
    return { ok: false };
  }
}

// Contagem para o sino: vem do cache de servidor (cerca de 60 s). Sem login ou
// com falha, volta nulo e o sino fica sem selo.
export async function unreadCountAction(): Promise<number | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  try {
    return await loadUnreadCountCached(user.claims);
  } catch (error) {
    console.error("Falha ao contar as notificações:", error);
    return null;
  }
}

export async function markNotificationReadAction(
  input: unknown,
): Promise<boolean> {
  const parsed = markNotificationReadInputSchema.safeParse(input);
  if (!parsed.success) return false;
  const user = await getCurrentUser();
  if (!user) return false;
  try {
    await withUser(user.claims, (tx) =>
      createNotificationRepository(tx).markRead(parsed.data.id),
    );
    updateTag(unreadCountTag(user.id));
    return true;
  } catch (error) {
    console.error("Falha ao marcar a notificação como lida:", error);
    return false;
  }
}

export async function markAllNotificationsReadAction(): Promise<boolean> {
  const user = await getCurrentUser();
  if (!user) return false;
  try {
    await withUser(user.claims, (tx) =>
      createNotificationRepository(tx).markAllRead(),
    );
    updateTag(unreadCountTag(user.id));
    return true;
  } catch (error) {
    console.error("Falha ao marcar as notificações como lidas:", error);
    return false;
  }
}

// Depois de aceitar ou recusar um pedido de seguir (ação em app/_follow), a
// contagem muda: o banco já marca o pedido como lido; aqui só se invalida.
export async function refreshUnreadCountAction(): Promise<void> {
  const user = await getCurrentUser();
  if (user) updateTag(unreadCountTag(user.id));
}
