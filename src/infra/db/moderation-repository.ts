import { asc, eq, sql } from "drizzle-orm";
import type {
  ContestStatus,
  ProfileField,
  SanctionKind,
} from "@/contracts/moderation";
import type {
  ApplySanctionOutcome,
  ContestReviewOutcome,
  ClearProfileOutcome,
  ContestableAction,
  ContestSubmitOutcome,
  LiftSanctionOutcome,
  ModerationRepository,
  RemovedProfileContent,
  SanctionAccount,
} from "@/domain/moderation/ports";
import type { ProfileSummary } from "@/domain/early-access/ports";
import type { ReportReason, ReportTargetType } from "@/contracts/report";
import type { Tx } from "./client";
import { reports } from "./schema";

const INSUFFICIENT_PRIVILEGE = "42501";

function pgCode(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  const e = error as { code?: unknown; cause?: { code?: unknown } };
  const code = e.cause?.code ?? e.code;
  return typeof code === "string" ? code : undefined;
}

type AccountRow = {
  user_id: string;
  handle: string;
  display_name: string | null;
  avatar_url: string | null;
  restriction: "suspended" | "banned" | null;
  ends_at: Date | null;
};

function toAccount(r: AccountRow): SanctionAccount {
  return {
    userId: r.user_id,
    handle: r.handle,
    displayName: r.display_name,
    avatarUrl: r.avatar_url,
    restriction: r.restriction
      ? {
          kind: r.restriction,
          endsAt: r.ends_at ? new Date(r.ends_at) : null,
        }
      : null,
  };
}

// O valor tirado de cada ação sobre perfil (`app.moderation_profile_removals`,
// migration 0089): o banco só devolve as próprias ou tudo para `reports`.
async function loadRemovals(
  tx: Tx,
  actionIds: string[],
): Promise<Map<string, RemovedProfileContent>> {
  if (actionIds.length === 0) return new Map();
  const rows = await tx.execute<{
    action_id: string;
    field: ProfileField;
    previous_value: string;
  }>(
    sql`select * from app.moderation_profile_removals(${uuidArray(actionIds)})`,
  );
  return new Map(
    rows.map((r) => [r.action_id, { field: r.field, value: r.previous_value }]),
  );
}

function uuidArray(ids: string[]) {
  return sql`array[${sql.join(
    ids.map((id) => sql`${id}::uuid`),
    sql`, `,
  )}]::uuid[]`;
}

type Outcome = Awaited<ReturnType<ModerationRepository["act"]>>;

// Roda dentro do `withUser`. Quem pode agir e sobre quem é decisão do banco
// (`app.moderation_act`, migration 0071); aqui só se chama e se traduz.
export function createModerationRepository(tx: Tx): ModerationRepository {
  return {
    async act(reportId, action, reason) {
      try {
        // Savepoint: o erro de permissão não pode abortar a transação inteira.
        const rows = await tx.transaction((sp) =>
          sp.execute<{ r: Outcome }>(
            sql`select app.moderation_act(${reportId}::uuid, ${action}, ${reason}) as r`,
          ),
        );
        return rows[0]?.r ?? "not_found";
      } catch (error) {
        if (pgCode(error) === INSUFFICIENT_PRIVILEGE) return "forbidden";
        throw error;
      }
    },

    async clearProfile(reportId, fields, reason) {
      try {
        const [row] = await tx.transaction((sp) =>
          sp.execute<{
            result: Exclude<ClearProfileOutcome, "forbidden">;
            target_user_id: string | null;
          }>(
            sql`select * from app.moderation_profile_clear(${reportId}::uuid, array[${sql.join(
              fields.map((f) => sql`${f}`),
              sql`, `,
            )}]::text[], ${reason})`,
          ),
        );
        return {
          outcome: row?.result ?? "not_found",
          targetUserId: row?.target_user_id ?? null,
        };
      } catch (error) {
        if (pgCode(error) === INSUFFICIENT_PRIVILEGE) {
          return { outcome: "forbidden", targetUserId: null };
        }
        throw error;
      }
    },

    async listMyNotices() {
      const rows = await tx.execute<{
        action_id: string;
        action: ContestableAction;
        reason: string;
        created_at: Date;
        comment_id: string | null;
        title_id: string | null;
        comment_body: string | null;
        contest_id: string | null;
        contest_status: ContestStatus | null;
        contest_message: string | null;
        contest_review_reason: string | null;
        contest_created_at: Date | null;
        contest_reviewed_at: Date | null;
      }>(sql`select * from app.my_moderation_notices()`);
      const removals = await loadRemovals(
        tx,
        rows.map((r) => r.action_id),
      );
      return rows.map((r) => ({
        removed: removals.get(r.action_id) ?? null,
        actionId: r.action_id,
        action: r.action,
        reason: r.reason,
        createdAt: new Date(r.created_at),
        comment:
          r.comment_id && r.title_id && r.comment_body !== null
            ? { id: r.comment_id, titleId: r.title_id, body: r.comment_body }
            : null,
        contest:
          r.contest_id && r.contest_status && r.contest_message !== null
            ? {
                id: r.contest_id,
                status: r.contest_status,
                message: r.contest_message,
                reviewReason: r.contest_review_reason,
                createdAt: new Date(r.contest_created_at as Date),
                reviewedAt: r.contest_reviewed_at
                  ? new Date(r.contest_reviewed_at)
                  : null,
              }
            : null,
      }));
    },

    async noticeSummary() {
      const [row] = await tx.execute<{ total: number; unseen: number }>(
        sql`select * from app.moderation_notice_summary()`,
      );
      return { total: row?.total ?? 0, unseen: row?.unseen ?? 0 };
    },

    async markNoticesSeen() {
      await tx.execute(sql`select app.moderation_notices_mark_seen()`);
    },

    async submitContest(actionId, message) {
      const rows = await tx.execute<{ r: ContestSubmitOutcome }>(
        sql`select app.moderation_contest_submit(${actionId}::uuid, ${message}) as r`,
      );
      return rows[0]?.r ?? "not_found";
    },

    async listOpenContests(limit) {
      try {
        const rows = await tx.transaction((sp) =>
          sp.execute<{
            action_id: string;
            contest_id: string;
            message: string;
            created_at: Date;
            action: ContestableAction;
            reason: string;
            actor_id: string;
            action_created_at: Date;
            target_user_id: string;
            comment_id: string | null;
            title_id: string | null;
            comment_body: string | null;
            contains_spoilers: boolean | null;
            moderation_status: "published" | "hidden" | "removed" | null;
          }>(
            sql`select * from app.moderation_open_contests(${limit}::integer)`,
          ),
        );
        const removals = await loadRemovals(
          tx,
          rows.map((r) => r.action_id),
        );
        return rows.map((r) => ({
          id: r.contest_id,
          message: r.message,
          createdAt: new Date(r.created_at),
          action: r.action,
          removed: removals.get(r.action_id) ?? null,
          actionReason: r.reason,
          actionAt: new Date(r.action_created_at),
          actorId: r.actor_id,
          targetUserId: r.target_user_id,
          comment:
            r.comment_id &&
            r.title_id &&
            r.comment_body !== null &&
            r.moderation_status
              ? {
                  id: r.comment_id,
                  titleId: r.title_id,
                  body: r.comment_body,
                  containsSpoilers: r.contains_spoilers === true,
                  moderationStatus: r.moderation_status,
                }
              : null,
        }));
      } catch (error) {
        if (pgCode(error) === INSUFFICIENT_PRIVILEGE) return "forbidden";
        throw error;
      }
    },

    async reviewContest(contestId, decision, reason) {
      try {
        const rows = await tx.transaction((sp) =>
          sp.execute<{ r: ContestReviewOutcome }>(
            sql`select app.moderation_contest_review(${contestId}::uuid, ${decision}, ${reason}) as r`,
          ),
        );
        return rows[0]?.r ?? "not_found";
      } catch (error) {
        if (pgCode(error) === INSUFFICIENT_PRIVILEGE) return "forbidden";
        throw error;
      }
    },

    async applySanction({ userId, kind, days, reason, reportId }) {
      try {
        const rows = await tx.transaction((sp) =>
          sp.execute<{ r: Exclude<ApplySanctionOutcome, "forbidden"> }>(
            sql`select app.moderation_sanction_apply(${userId}::uuid, ${kind}, ${days}::integer, ${reason}, ${reportId}::uuid) as r`,
          ),
        );
        return rows[0]?.r ?? "not_found";
      } catch (error) {
        if (pgCode(error) === INSUFFICIENT_PRIVILEGE) return "forbidden";
        throw error;
      }
    },

    async liftSanction(sanctionId, reason) {
      try {
        const rows = await tx.transaction((sp) =>
          sp.execute<{ r: Exclude<LiftSanctionOutcome, "forbidden"> }>(
            sql`select app.moderation_sanction_lift(${sanctionId}::uuid, ${reason}) as r`,
          ),
        );
        return rows[0]?.r ?? "not_found";
      } catch (error) {
        if (pgCode(error) === INSUFFICIENT_PRIVILEGE) return "forbidden";
        throw error;
      }
    },

    async sanctionHistory(userId) {
      try {
        const rows = await tx.transaction((sp) =>
          sp.execute<{
            sanction_id: string;
            action_id: string;
            kind: SanctionKind;
            days: number | null;
            starts_at: Date;
            ends_at: Date | null;
            lifted_at: Date | null;
            reason: string;
            actor_id: string;
            counts_as_repeat: boolean;
          }>(
            sql`select * from app.moderation_sanction_history(${userId}::uuid)`,
          ),
        );
        return rows.map((r) => ({
          id: r.sanction_id,
          actionId: r.action_id,
          kind: r.kind,
          days: r.days,
          startsAt: new Date(r.starts_at),
          endsAt: r.ends_at ? new Date(r.ends_at) : null,
          liftedAt: r.lifted_at ? new Date(r.lifted_at) : null,
          reason: r.reason,
          actorId: r.actor_id,
          countsAsRepeat: r.counts_as_repeat,
        }));
      } catch (error) {
        if (pgCode(error) === INSUFFICIENT_PRIVILEGE) return "forbidden";
        throw error;
      }
    },

    async myRestriction() {
      const [row] = await tx.execute<{
        kind: "suspended" | "banned";
        ends_at: Date | null;
      }>(sql`select * from app.my_restriction()`);
      return row
        ? {
            kind: row.kind,
            endsAt: row.ends_at ? new Date(row.ends_at) : null,
          }
        : null;
    },

    async findSanctionAccount(handle) {
      try {
        const [row] = await tx.transaction((sp) =>
          sp.execute<AccountRow>(
            sql`select * from app.moderation_account_find(${handle})`,
          ),
        );
        return row ? toAccount(row) : null;
      } catch (error) {
        if (pgCode(error) === INSUFFICIENT_PRIVILEGE) return "forbidden";
        throw error;
      }
    },

    async listRestrictedAccounts(limit, offset) {
      try {
        const rows = await tx.transaction((sp) =>
          sp.execute<AccountRow>(
            sql`select * from app.moderation_restricted_accounts(${limit}::integer, ${offset}::integer)`,
          ),
        );
        return rows.map(toAccount);
      } catch (error) {
        if (pgCode(error) === INSUFFICIENT_PRIVILEGE) return "forbidden";
        throw error;
      }
    },

    async listMySanctionNotices() {
      const rows = await tx.execute<{
        action_id: string;
        kind: SanctionKind;
        days: number | null;
        reason: string;
        created_at: Date;
        ends_at: Date | null;
        lifted_at: Date | null;
        contest_id: string | null;
        contest_status: ContestStatus | null;
        contest_message: string | null;
        contest_review_reason: string | null;
        contest_created_at: Date | null;
        contest_reviewed_at: Date | null;
      }>(sql`select * from app.my_sanction_notices()`);
      return rows.map((r) => ({
        actionId: r.action_id,
        kind: r.kind,
        days: r.days,
        reason: r.reason,
        createdAt: new Date(r.created_at),
        endsAt: r.ends_at ? new Date(r.ends_at) : null,
        liftedAt: r.lifted_at ? new Date(r.lifted_at) : null,
        contest:
          r.contest_id && r.contest_status && r.contest_message !== null
            ? {
                id: r.contest_id,
                status: r.contest_status,
                message: r.contest_message,
                reviewReason: r.contest_review_reason,
                createdAt: new Date(r.contest_created_at as Date),
                reviewedAt: r.contest_reviewed_at
                  ? new Date(r.contest_reviewed_at)
                  : null,
              }
            : null,
      }));
    },

    async listOpenSanctionContests(limit) {
      try {
        const rows = await tx.transaction((sp) =>
          sp.execute<{
            contest_id: string;
            message: string;
            created_at: Date;
            action_id: string;
            kind: SanctionKind;
            days: number | null;
            reason: string;
            actor_id: string;
            action_created_at: Date;
            target_user_id: string;
            ends_at: Date | null;
            lifted_at: Date | null;
          }>(
            sql`select * from app.moderation_open_sanction_contests(${limit}::integer)`,
          ),
        );
        return rows.map((r) => ({
          id: r.contest_id,
          message: r.message,
          createdAt: new Date(r.created_at),
          actionId: r.action_id,
          kind: r.kind,
          days: r.days,
          actionReason: r.reason,
          actionAt: new Date(r.action_created_at),
          actorId: r.actor_id,
          targetUserId: r.target_user_id,
          endsAt: r.ends_at ? new Date(r.ends_at) : null,
          liftedAt: r.lifted_at ? new Date(r.lifted_at) : null,
        }));
      } catch (error) {
        if (pgCode(error) === INSUFFICIENT_PRIVILEGE) return "forbidden";
        throw error;
      }
    },

    async listOpenReports(limit) {
      const [perm] = await tx.execute<{ ok: boolean }>(
        sql`select app.has_permission('reports') as ok`,
      );
      if (perm?.ok !== true) return "forbidden";
      const rows = await tx
        .select()
        .from(reports)
        .where(eq(reports.status, "open"))
        .orderBy(asc(reports.createdAt), asc(reports.id))
        .limit(limit);
      if (rows.length === 0) return [];

      const comments = await tx.execute<{
        report_id: string;
        comment_id: string;
        title_id: string;
        body: string;
        contains_spoilers: boolean;
        moderation_status: "published" | "hidden" | "removed";
        created_at: Date;
      }>(
        sql`select * from app.moderation_reported_comments(array[${sql.join(
          rows.map((r) => sql`${r.id}::uuid`),
          sql`, `,
        )}]::uuid[])`,
      );
      const commentByReport = new Map(comments.map((c) => [c.report_id, c]));

      const bios = await tx.execute<{ report_id: string; bio: string | null }>(
        sql`select * from app.moderation_reported_profiles(${uuidArray(rows.map((r) => r.id))})`,
      );
      const bioByReport = new Map(bios.map((b) => [b.report_id, b.bio]));

      const ids = [...new Set(rows.map((r) => r.targetUserId))];
      const summaries = await tx.execute<{
        id: string;
        handle: string;
        display_name: string | null;
        avatar_url: string | null;
      }>(
        sql`select * from app.admin_profile_summaries(array[${sql.join(
          ids.map((id) => sql`${id}::uuid`),
          sql`, `,
        )}]::uuid[])`,
      );
      const profileById = new Map<string, ProfileSummary>(
        summaries.map((s) => [
          s.id,
          {
            handle: s.handle,
            displayName: s.display_name,
            avatarUrl: s.avatar_url,
          },
        ]),
      );

      return rows.map((r) => {
        const c = commentByReport.get(r.id);
        return {
          id: r.id,
          targetType: r.targetType as ReportTargetType,
          targetId: r.targetId,
          targetUserId: r.targetUserId,
          reason: r.reason as ReportReason,
          details: r.details,
          createdAt: r.createdAt,
          comment: c
            ? {
                id: c.comment_id,
                titleId: c.title_id,
                body: c.body,
                containsSpoilers: c.contains_spoilers,
                moderationStatus: c.moderation_status,
                createdAt: new Date(c.created_at),
              }
            : null,
          targetProfile: profileById.get(r.targetUserId) ?? null,
          targetBio: bioByReport.get(r.id) ?? null,
        };
      });
    },
  };
}
