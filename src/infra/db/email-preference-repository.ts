import { sql } from "drizzle-orm";
import type { EmailPreferenceRepository } from "@/domain/email/ports";
import type { Tx } from "./client";

// Preferências da pessoa logada (migrations 0094 e 0095). Usar dentro de
// `withUser`: as funções só alcançam a própria linha.
export function createEmailPreferenceRepository(
  db: Tx,
): EmailPreferenceRepository {
  return {
    async getAnnouncements() {
      const rows = await db.execute<{ enabled: boolean }>(
        sql`select app.email_announcements_preference_get() as enabled`,
      );
      return Array.from(rows)[0]?.enabled === true;
    },

    async getFollowRequest() {
      const rows = await db.execute<{ enabled: boolean }>(
        sql`select enabled from app.notification_email_preferences_get()
            where type = 'follow_request'`,
      );
      return Array.from(rows)[0]?.enabled ?? null;
    },

    async setAnnouncements(enabled) {
      await db.execute(
        sql`select app.email_announcements_preference_set(${enabled}::boolean)`,
      );
    },

    async setFollowRequest(enabled) {
      await db.execute(
        sql`select app.notification_email_preference_set('follow_request', ${enabled}::boolean)`,
      );
    },
  };
}
