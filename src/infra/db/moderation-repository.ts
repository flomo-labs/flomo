import { asc, eq, sql } from "drizzle-orm";
import type { ModerationRepository } from "@/domain/moderation/ports";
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
        };
      });
    },
  };
}
