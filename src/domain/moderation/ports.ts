import type { ModerationAction } from "@/contracts/moderation";
import type { ReportReason, ReportTargetType } from "@/contracts/report";
import type { ProfileSummary } from "../early-access/ports";

export type ActOnReportOutcome =
  | "ok"
  | "forbidden"
  | "not_found"
  | "already_handled"
  | "self"
  | "protected"
  | "not_applicable"
  | "target_gone"
  | "conflict";

export type ReportedComment = {
  id: string;
  titleId: string;
  body: string;
  containsSpoilers: boolean;
  moderationStatus: "published" | "hidden" | "removed";
  createdAt: Date;
};

// Uma denúncia aberta na fila, com o conteúdo e a pessoa denunciada.
export type QueuedReport = {
  id: string;
  targetType: ReportTargetType;
  targetId: string;
  targetUserId: string;
  reason: ReportReason;
  details: string | null;
  createdAt: Date;
  // `null` em denúncia de perfil ou de comentário já apagado.
  comment: ReportedComment | null;
  // `null` se a conta já não tem perfil.
  targetProfile: ProfileSummary | null;
};

// Porta da moderação, implementada em infra/ (ADR-001). A decisão final é do
// banco (`app.moderation_act`, RLS de `reports`): permissão, autoajuda,
// proteção de admin e auditoria.
export interface ModerationRepository {
  act(
    reportId: string,
    action: ModerationAction,
    reason: string,
  ): Promise<ActOnReportOutcome>;
  // Denúncias abertas, as mais antigas primeiro; `forbidden` sem a permissão
  // `reports`.
  listOpenReports(limit: number): Promise<QueuedReport[] | "forbidden">;
}

export type ModerationDeps = { moderation: ModerationRepository };
