import { z } from "zod";

// Permissões de moderação (#671). Cada moderador tem as suas, sem exclusão
// entre elas; `admin` vale como todas. Permissão nova entra só aqui: o banco
// confere apenas o formato da chave (`moderator_permissions`), então não pede
// migration. Cada permissão, o que libera e quem a usa:
export const MODERATOR_PERMISSIONS = [
  // Fila de denúncias e ações sobre o conteúdo denunciado (#797, #798).
  "reports",
  // Curadoria da qualidade do conteúdo, como casamentos da importação (#663).
  "curation",
  // Advertir, suspender e banir (#801): a mais pesada, por isso à parte.
  "sanctions",
] as const;

export type ModeratorPermission = (typeof MODERATOR_PERMISSIONS)[number];

export const moderatorPermissionSchema = z.enum(MODERATOR_PERMISSIONS);

export const grantPermissionInputSchema = z.object({
  userId: z.uuid(),
  permission: moderatorPermissionSchema,
});

export type GrantPermissionInput = z.infer<typeof grantPermissionInputSchema>;

// Ações do moderador sobre uma denúncia (#797). `hide`, `remove` e
// `mark_spoiler` valem para comentário; `dismiss` vale para qualquer alvo e
// encerra a denúncia sem mexer no conteúdo. Perfil só aceita `dismiss` por
// enquanto (suspender e banir ficam na #801).
export const MODERATION_ACTIONS = [
  "hide",
  "remove",
  "mark_spoiler",
  "dismiss",
] as const;

export type ModerationAction = (typeof MODERATION_ACTIONS)[number];

export const moderationActionSchema = z.enum(MODERATION_ACTIONS);

export const MODERATION_REASON_MAX_LENGTH = 500;

export const moderateReportInputSchema = z.object({
  reportId: z.uuid(),
  action: moderationActionSchema,
  // Todo ato de moderação tem motivo; só espaços não vale.
  reason: z.string().trim().min(1).max(MODERATION_REASON_MAX_LENGTH),
});

export type ModerateReportInput = z.infer<typeof moderateReportInputSchema>;

// Contestação de uma ação do moderador (#799). A pessoa moderada contesta cada
// ação uma vez, com uma mensagem; outra pessoa com a permissão `reports`
// decide: manter (`uphold`) ou desfazer (`reverse`), com motivo.
export const CONTEST_MESSAGE_MAX_LENGTH = 500;

export const contestSubmitInputSchema = z.object({
  actionId: z.uuid(),
  message: z.string().trim().min(1).max(CONTEST_MESSAGE_MAX_LENGTH),
});

export type ContestSubmitInput = z.infer<typeof contestSubmitInputSchema>;

export const CONTEST_DECISIONS = ["uphold", "reverse"] as const;

export type ContestDecision = (typeof CONTEST_DECISIONS)[number];

export const contestReviewInputSchema = z.object({
  contestId: z.uuid(),
  decision: z.enum(CONTEST_DECISIONS),
  reason: z.string().trim().min(1).max(MODERATION_REASON_MAX_LENGTH),
});

export type ContestReviewInput = z.infer<typeof contestReviewInputSchema>;

export type ContestStatus = "open" | "upheld" | "reversed";
