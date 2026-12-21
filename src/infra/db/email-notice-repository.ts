import { sql } from "drizzle-orm";
import type {
  NoticeAudience,
  NoticeEmailRepository,
} from "@/domain/email/ports";
import type { Db, Tx } from "./client";

// Funções `app.email_*` (migration 0084), todas security definer e só para o
// usuário do app: a rotina de envio não tem um usuário, e as tabelas de e-mail
// não têm grant para o cliente.
export function createEmailNoticeRepository(
  db: Db | Tx,
): NoticeEmailRepository {
  const before = (audience: NoticeAudience) =>
    audience.registeredBefore.toISOString();

  return {
    async countPending(audience) {
      const rows = await db.execute<{ count: number }>(
        sql`select app.email_notice_pending_count(${audience.noticeId}, ${before(audience)}::timestamptz, ${audience.onlyUserId ?? null}::uuid) as count`,
      );
      return Number(Array.from(rows)[0]?.count ?? 0);
    },

    async claim(audience, limit) {
      const rows = await db.execute<{ user_id: string; email: string }>(
        sql`select user_id, email from app.email_notice_claim(${audience.noticeId}, ${before(audience)}::timestamptz, ${limit}, ${audience.onlyUserId ?? null}::uuid)`,
      );
      return Array.from(rows, (row) => ({
        userId: row.user_id,
        email: row.email,
      }));
    },

    async release(noticeId, userId) {
      await db.execute(
        sql`select app.email_notice_release(${noticeId}, ${userId}::uuid)`,
      );
    },

    async optOutOfAnnouncements(userId) {
      const rows = await db.execute<{ done: boolean }>(
        sql`select app.email_announcements_opt_out(${userId}::uuid) as done`,
      );
      return Array.from(rows)[0]?.done === true;
    },
  };
}
