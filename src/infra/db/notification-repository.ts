import { sql } from "drizzle-orm";
import {
  NOTIFICATIONS_PAGE_SIZE,
  NOTIFICATION_TYPES,
  OPTIONAL_NOTIFICATION_TYPES,
  type NotificationPreferences,
  type NotificationType,
} from "@/contracts/notification";
import type { NotificationRepository } from "@/domain/notification/ports";
import type { Tx } from "./client";

type Row = {
  id: string;
  type: NotificationType;
  actor_id: string | null;
  actor_handle: string | null;
  actor_display_name: string | null;
  actor_avatar_url: string | null;
  actor_count: number;
  target_type: string | null;
  target_id: string | null;
  created_at: Date;
  read_at: Date | null;
};

// Roda dentro do `withUser`. O que a pessoa vê (retenção, bloqueio) é decisão
// do banco (`app.notifications_list`, migration 0074); aqui só se chama.
export function createNotificationRepository(tx: Tx): NotificationRepository {
  return {
    async list(cursor) {
      // Pede uma a mais para saber se há próxima página.
      const rows = await tx.execute<Row>(
        sql`select * from app.notifications_list(
          ${NOTIFICATIONS_PAGE_SIZE + 1}::integer,
          ${cursor ? cursor.createdAt.toISOString() : null}::timestamptz,
          ${cursor?.id ?? null}::uuid)`,
      );
      const page = rows.slice(0, NOTIFICATIONS_PAGE_SIZE);
      const last = page.at(-1);
      return {
        // Tipo que o contrato ainda não conhece não é mostrado.
        items: page
          .filter((r) =>
            (NOTIFICATION_TYPES as readonly string[]).includes(r.type),
          )
          .map((r) => ({
            id: r.id,
            type: r.type,
            actor:
              r.actor_id && r.actor_handle
                ? {
                    id: r.actor_id,
                    handle: r.actor_handle,
                    displayName: r.actor_display_name,
                    avatarUrl: r.actor_avatar_url,
                  }
                : null,
            actorCount: r.actor_count,
            targetType: r.target_type,
            targetId: r.target_id,
            createdAt: new Date(r.created_at),
            readAt: r.read_at ? new Date(r.read_at) : null,
          })),
        nextCursor:
          rows.length > NOTIFICATIONS_PAGE_SIZE && last
            ? { createdAt: new Date(last.created_at), id: last.id }
            : null,
      };
    },

    async unreadCount() {
      const rows = await tx.execute<{ n: number }>(
        sql`select app.notifications_unread_count() as n`,
      );
      return rows[0]?.n ?? 0;
    },

    async markRead(id) {
      const rows = await tx.execute<{ r: boolean }>(
        sql`select app.notification_mark_read(${id}::uuid) as r`,
      );
      return rows[0]?.r === true;
    },

    async markAllRead() {
      const rows = await tx.execute<{ n: number }>(
        sql`select app.notifications_mark_all_read() as n`,
      );
      return rows[0]?.n ?? 0;
    },

    async getPreferences() {
      const rows = await tx.execute<{ type: string; enabled: boolean }>(
        sql`select * from app.notification_preferences_get()`,
      );
      const prefs = Object.fromEntries(
        OPTIONAL_NOTIFICATION_TYPES.map((t) => [t, true]),
      ) as NotificationPreferences;
      for (const r of rows) {
        if ((OPTIONAL_NOTIFICATION_TYPES as readonly string[]).includes(r.type))
          prefs[r.type as keyof NotificationPreferences] = r.enabled;
      }
      return prefs;
    },

    async commentTargets(ids) {
      const map = new Map<
        string,
        { titleId: string; episodeId: string | null }
      >();
      if (ids.length === 0) return map;
      const list = sql.join(
        ids.map((id) => sql`${id}::uuid`),
        sql`, `,
      );
      const rows = await tx.execute<{
        id: string;
        title_id: string;
        episode_id: string | null;
      }>(
        sql`select id, title_id, episode_id from public.comments where id in (${list})`,
      );
      for (const r of rows)
        map.set(r.id, { titleId: r.title_id, episodeId: r.episode_id });
      return map;
    },

    async ideaTargets(ids) {
      const map = new Map<
        string,
        {
          title: string;
          declineReason: string | null;
          mergedIntoTitle: string | null;
        }
      >();
      if (ids.length === 0) return map;
      const list = sql.join(
        ids.map((id) => sql`${id}::uuid`),
        sql`, `,
      );
      const rows = await tx.execute<{
        id: string;
        title: string;
        decline_reason: string | null;
        merged_into_title: string | null;
      }>(
        sql`select id, title, decline_reason, merged_into_title from app.ideas_mine() where id in (${list})`,
      );
      for (const r of rows)
        map.set(r.id, {
          title: r.title,
          declineReason: r.decline_reason,
          mergedIntoTitle: r.merged_into_title,
        });
      return map;
    },

    async setPreference(type, enabled) {
      await tx.execute(
        sql`select app.notification_preference_set(${type}, ${enabled}::boolean)`,
      );
    },
  };
}
