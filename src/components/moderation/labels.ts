import {
  PROFILE_FIELDS,
  type ModerationAction,
  type ProfileField,
} from "@/contracts/moderation";
import { isProvisionalHandle } from "@/contracts/profile";
import type { QueuedReport } from "@/domain/moderation/ports";
import type messages from "@/messages/pt-BR.json";

export type QueueLabels = (typeof messages)["moderacao"]["fila"];

export type ModeratorLabels = (typeof messages)["moderacao"]["moderadores"];

export type NoticeLabels = (typeof messages)["moderacao"]["avisos"];
export type ContestLabels = (typeof messages)["moderacao"]["contestacoes"];

export type AccountLabels = (typeof messages)["moderacao"]["contas"];

export type SanctionLabels = (typeof messages)["moderacao"]["sancoes"];
export type SanctionNoticeLabels = SanctionLabels["avisos"];
export type SanctionContestLabels = SanctionLabels["contestacoes"];

// O que o diálogo de decisão usa; vale para a contestação de ação e de sanção.
export type ReviewDialogLabels = Pick<
  ContestLabels,
  | "dialogTitle"
  | "dialogDescription"
  | "reasonLabel"
  | "reasonHint"
  | "confirm"
  | "cancel"
  | "done"
  | "failed"
  | "errors"
>;

export type IdeaModerationLabels = (typeof messages)["moderacao"]["ideias"];

export const formatDate = (date: Date) =>
  new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  }).format(date);

export function fill(text: string, values: Record<string, string>) {
  return text.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "");
}

// O que o moderador escolhe na fila: as ações sobre comentário, dispensar e,
// no perfil, limpar conteúdo (cuja escolha de campos fica no diálogo).
export type QueueAction = ModerationAction | "clear_profile";

// Campos do perfil denunciado que têm o que limpar (espelha
// `app.moderation_profile_clear`: vazio e nome provisório não contam).
export function clearableFields(
  report: Pick<QueuedReport, "targetProfile" | "targetBio">,
): ProfileField[] {
  const profile = report.targetProfile;
  if (!profile) return [];
  const filled: Record<ProfileField, boolean> = {
    display_name: !!profile.displayName?.trim(),
    bio: !!report.targetBio?.trim(),
    avatar: !!profile.avatarUrl?.trim(),
    handle: !isProvisionalHandle(profile.handle),
  };
  return PROFILE_FIELDS.filter((field) => filled[field]);
}

// Ações que cada alvo aceita (espelha as funções do banco): comentário
// existente aceita as quatro; perfil, limpar o que houver ou dispensar;
// comentário já apagado, só dispensar.
export function actionsFor(
  report: Pick<
    QueuedReport,
    "targetType" | "comment" | "targetProfile" | "targetBio"
  >,
): QueueAction[] {
  if (report.targetType === "profile") {
    return clearableFields(report).length > 0
      ? ["clear_profile", "dismiss"]
      : ["dismiss"];
  }
  return report.comment
    ? ["hide", "remove", "mark_spoiler", "dismiss"]
    : ["dismiss"];
}

// "1 dia" ou "7 dias" (prazo da suspensão).
export function daysText(
  labels: { daysOne: string; daysOther: string },
  days: number,
) {
  return fill(days === 1 ? labels.daysOne : labels.daysOther, {
    days: String(days),
  });
}
