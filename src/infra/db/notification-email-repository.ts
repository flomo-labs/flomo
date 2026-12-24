import { sql } from "drizzle-orm";
import type {
  NotificationEmailRepository,
  NotificationEmailType,
} from "@/domain/email/ports";
import type { Db, Tx } from "./client";

// Funções `app.notification_email_*` (migration 0094), security definer e só
// para o usuário do app: a rotina de envio não tem um usuário.
export function createNotificationEmailRepository(
  db: Db | Tx,
): NotificationEmailRepository {
  return {
    async claim(limit) {
      const rows = await db.execute<{
        user_id: string;
        email: string;
        type: NotificationEmailType;
        source_id: string;
      }>(
        sql`select user_id, email, type, source_id from app.notification_email_claim(${limit})`,
      );
      return Array.from(rows, (row) => ({
        userId: row.user_id,
        email: row.email,
        type: row.type,
        sourceId: row.source_id,
      }));
    },

    async release({ userId, type, sourceId }) {
      await db.execute(
        sql`select app.notification_email_release(${userId}::uuid, ${type}, ${sourceId}::uuid)`,
      );
    },

    async optOutOfFollowRequests(userId) {
      const rows = await db.execute<{ done: boolean }>(
        sql`select app.notification_email_opt_out(${userId}::uuid) as done`,
      );
      return Array.from(rows)[0]?.done === true;
    },
  };
}
