import type { ModerationAction } from "@/contracts/moderation";
import type messages from "@/messages/pt-BR.json";

export type QueueLabels = (typeof messages)["moderacao"]["fila"];

export type NoticeLabels = (typeof messages)["moderacao"]["avisos"];
export type ContestLabels = (typeof messages)["moderacao"]["contestacoes"];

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
