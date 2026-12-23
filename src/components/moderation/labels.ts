import type { ModerationAction } from "@/contracts/moderation";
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

export const formatDate = (date: Date) =>
  new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  }).format(date);

export function fill(text: string, values: Record<string, string>) {
  return text.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "");
}

// Ações que cada alvo aceita (espelha `app.moderation_act`): comentário
// existente aceita as quatro; perfil e comentário já apagado, só dispensar.
export function actionsFor(report: {
  targetType: "comment" | "profile";
  hasComment: boolean;
}): ModerationAction[] {
  return report.targetType === "comment" && report.hasComment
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
