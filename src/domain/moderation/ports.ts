import type {
  ContestDecision,
  RestrictionKind,
  SanctionKind,
  ContestStatus,
  ModerationAction,
  ProfileClearAction,
  ProfileField,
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
  // Bio do perfil denunciado (#817); `null` fora de denúncia de perfil.
  targetBio: string | null;
};

// O que a moderação tirou de um perfil: o campo e o valor anterior.
export type RemovedProfileContent = { field: ProfileField; value: string };

export type ClearProfileOutcome =
  | "ok"
  | "forbidden"
  | "not_found"
  | "already_handled"
  | "self"
  | "protected"
  | "not_applicable"
  | "target_gone"
  | "nothing_to_clear";

export type ContestSubmitOutcome = "ok" | "not_found" | "already_contested";

export type ContestReviewOutcome =
  | "ok"
  | "forbidden"
  | "not_found"
  | "already_reviewed"
  | "same_actor"
  | "self"
  | "protected"
  | "ban_requires_admin";

// Ações sobre conteúdo que a pessoa moderada contesta nesta fila (sanção tem
// fila própria).
export type ContestableAction =
  | "hide"
  | "remove"
  | "mark_spoiler"
  | ProfileClearAction;

// Aviso de moderação para a pessoa moderada (#799). Nunca traz quem agiu nem
// quem denunciou.
export type ModerationNotice = {
  actionId: string;
  action: ContestableAction;
  reason: string;
  createdAt: Date;
  // `null` se o comentário já não existe ou a ação é sobre o perfil.
  comment: { id: string; titleId: string; body: string } | null;
  // Só nas ações sobre o perfil (#817).
  removed: RemovedProfileContent | null;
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
  action: ContestableAction;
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
  // Só nas ações sobre o perfil (#817).
  removed: RemovedProfileContent | null;
};

export type ApplySanctionOutcome =
  | "ok"
  | "self"
  | "protected"
  | "ban_requires_admin"
  | "not_found"
  | "already_banned"
  | "report_not_found"
  | "already_handled"
  | "report_mismatch"
  | "forbidden";

export type LiftSanctionOutcome =
  | "ok"
  | "not_found"
  | "already_lifted"
  | "self"
  | "protected"
  | "ban_requires_admin"
  | "forbidden";

// Restrição ativa de quem está logado; `null` = sem restrição. `endsAt` é nulo
// no banimento.
export type MyRestriction = {
  kind: RestrictionKind;
  endsAt: Date | null;
} | null;

// Sanção na tela de avisos de quem a recebeu (#801). Nunca traz quem agiu.
export type SanctionNotice = {
  actionId: string;
  kind: SanctionKind;
  days: number | null;
  reason: string;
  createdAt: Date;
  endsAt: Date | null;
  liftedAt: Date | null;
  contest: ModerationNotice["contest"];
};

// Linha do histórico de sanções, mostrado a quem aplica a próxima.
export type SanctionHistoryItem = {
  id: string;
  actionId: string;
  kind: SanctionKind;
  days: number | null;
  startsAt: Date;
  endsAt: Date | null;
  liftedAt: Date | null;
  reason: string;
  actorId: string;
  // Não desfeita e dentro da janela de reincidência.
  countsAsRepeat: boolean;
};

// Contestação de sanção na fila de quem tem `sanctions`.
export type OpenSanctionContest = {
  id: string;
  message: string;
  createdAt: Date;
  actionId: string;
  kind: SanctionKind;
  days: number | null;
  actionReason: string;
  actionAt: Date;
  actorId: string;
  targetUserId: string;
  endsAt: Date | null;
  liftedAt: Date | null;
};

// Conta que a moderação pode sancionar sem denúncia (#963): só o que a
// identifica e a restrição em vigor.
export type SanctionAccount = {
  userId: string;
  handle: string;
  displayName: string | null;
  avatarUrl: string | null;
  restriction: MyRestriction;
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

  // Limpa campos do perfil denunciado (#817). `targetUserId` vem só no "ok".
  clearProfile(
    reportId: string,
    fields: ProfileField[],
    reason: string,
  ): Promise<{ outcome: ClearProfileOutcome; targetUserId: string | null }>;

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

  // Sanções (#801). O banco decide permissão, banimento só por admin,
  // autoajuda e proteção de admin.
  applySanction(input: {
    userId: string;
    kind: SanctionKind;
    days: number | null;
    reason: string;
    reportId: string | null;
  }): Promise<ApplySanctionOutcome>;
  liftSanction(
    sanctionId: string,
    reason: string,
  ): Promise<LiftSanctionOutcome>;
  sanctionHistory(userId: string): Promise<SanctionHistoryItem[] | "forbidden">;
  myRestriction(): Promise<MyRestriction>;
  // `null` = não há conta com este nome de usuário.
  findSanctionAccount(
    handle: string,
  ): Promise<SanctionAccount | null | "forbidden">;
  listRestrictedAccounts(
    limit: number,
    offset: number,
  ): Promise<SanctionAccount[] | "forbidden">;
  listMySanctionNotices(): Promise<SanctionNotice[]>;
  listOpenSanctionContests(
    limit: number,
  ): Promise<OpenSanctionContest[] | "forbidden">;
}

export type ModerationDeps = { moderation: ModerationRepository };
