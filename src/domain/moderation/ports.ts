import type {
  ContestDecision,
  ContestStatus,
  ModerationAction,
} from "@/contracts/moderation";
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

export type ContestSubmitOutcome = "ok" | "not_found" | "already_contested";

export type ContestReviewOutcome =
  | "ok"
  | "forbidden"
  | "not_found"
  | "already_reviewed"
  | "same_actor"
  | "self"
  | "protected";

// Aviso de moderação para a pessoa moderada (#799). Nunca traz quem agiu nem
// quem denunciou.
export type ModerationNotice = {
  actionId: string;
  action: "hide" | "remove" | "mark_spoiler";
  reason: string;
  createdAt: Date;
  // `null` se o comentário já não existe.
  comment: { id: string; titleId: string; body: string } | null;
  contest: {
    id: string;
    status: ContestStatus;
    message: string;
    reviewReason: string | null;
    createdAt: Date;
    reviewedAt: Date | null;
  } | null;
};

export type NoticeSummary = { total: number; unseen: number };

// Contestação aberta na fila do moderador.
export type OpenContest = {
  id: string;
  message: string;
  createdAt: Date;
  action: "hide" | "remove" | "mark_spoiler";
  actionReason: string;
  actionAt: Date;
  // Quem agiu na ação original: a tela esconde a decisão de quem é essa pessoa.
  actorId: string;
  targetUserId: string;
  comment: {
    id: string;
    titleId: string;
    body: string;
    containsSpoilers: boolean;
    moderationStatus: "published" | "hidden" | "removed";
  } | null;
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

  // Aviso e contestação (#799). O banco decide quem pode o quê.
  listMyNotices(): Promise<ModerationNotice[]>;
  noticeSummary(): Promise<NoticeSummary>;
  markNoticesSeen(): Promise<void>;
  submitContest(
    actionId: string,
    message: string,
  ): Promise<ContestSubmitOutcome>;
  listOpenContests(limit: number): Promise<OpenContest[] | "forbidden">;
  reviewContest(
    contestId: string,
    decision: ContestDecision,
    reason: string,
  ): Promise<ContestReviewOutcome>;
}

export type ModerationDeps = { moderation: ModerationRepository };
