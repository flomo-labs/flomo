import { z } from "zod";

// Notificações (#823, épica #87). O banco só confere o FORMATO do tipo (como as
// permissões de moderador), então tipo novo entra só aqui, sem migration.
// Primeira entrega, só no app; quem gera cada tipo é a #824.
export const NOTIFICATION_TYPES = [
  "follow_request",
  "follow_accepted",
  "new_follower",
  "comment_like",
  "moderation_notice",
  "moderation_sanction",
  "report_outcome",
  // Mudança de status de uma ideia sugerida pela pessoa (#933). O banco grava
  // o status novo em `target_type` (`idea_<status>`), sem quem moderou.
  "idea_status",
  // Resultado da contestação de um aviso ou sanção (#835). O banco grava a
  // decisão em `target_type` (`contest_<status>`), sem quem decidiu.
  "contest_outcome",
  // Importação em segundo plano concluída (#580).
  "import_done",
] as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

// Tipos que NUNCA guardam quem agiu (nem quem denunciou): o banco recusa
// `actor_id` neles (constraint `notifications_no_actor_for_moderation`).
export const ANONYMOUS_NOTIFICATION_TYPES = [
  "moderation_notice",
  "moderation_sanction",
  "report_outcome",
  "contest_outcome",
] as const;

export const NOTIFICATIONS_PAGE_SIZE = 30;

// A contagem de não lidas para em 100: a tela mostra "99+" (#826).
export const UNREAD_COUNT_CAP = 100;
export const UNREAD_COUNT_DISPLAY_MAX = 99;

export const notificationCursorSchema = z.object({
  createdAt: z.coerce.date(),
  id: z.uuid(),
});

export type NotificationCursor = z.infer<typeof notificationCursorSchema>;

export const markNotificationReadInputSchema = z.object({ id: z.uuid() });

// Preferências (#825). Os tipos que a pessoa pode desligar ficam aqui, um
// interruptor por tipo; os demais são fixos (importantes ou necessários) e o
// banco recusa gravar preferência neles. Tipo novo opcional entra só aqui (e
// na lista da tela, #827); sem linha de preferência o tipo vale como ligado.
export const OPTIONAL_NOTIFICATION_TYPES = [
  "follow_request",
  "new_follower",
  "follow_accepted",
  "comment_like",
  "idea_status",
  "import_done",
] as const satisfies readonly NotificationType[];

export type OptionalNotificationType =
  (typeof OPTIONAL_NOTIFICATION_TYPES)[number];

// Fixos: não podem ser desligados.
export const FIXED_NOTIFICATION_TYPES = [
  "moderation_notice",
  "moderation_sanction",
  "report_outcome",
  "contest_outcome",
] as const;

export const NOTIFICATION_CHANNELS = ["in_app"] as const;

export const setNotificationPreferenceInputSchema = z.object({
  type: z.enum(OPTIONAL_NOTIFICATION_TYPES),
  enabled: z.boolean(),
});

export type SetNotificationPreferenceInput = z.infer<
  typeof setNotificationPreferenceInputSchema
>;

// Todos os tipos opcionais, na ordem da lista, com o valor que vale hoje.
export type NotificationPreferences = Record<OptionalNotificationType, boolean>;
