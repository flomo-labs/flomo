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
  // Revisar sugestões de ideias e mudar o andamento delas em /em-breve (#265).
  "ideas",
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

// Limpeza de conteúdo ofensivo de um perfil denunciado (#817). O moderador
// escolhe os campos e o registro guarda uma ação por campo, para a pessoa
// poder contestar cada uma.
export const PROFILE_FIELDS = [
  "display_name",
  "bio",
  "avatar",
  "handle",
] as const;

export type ProfileField = (typeof PROFILE_FIELDS)[number];

export const PROFILE_CLEAR_ACTIONS = [
  "clear_display_name",
  "clear_bio",
  "clear_avatar",
  "reset_handle",
] as const;

export type ProfileClearAction = (typeof PROFILE_CLEAR_ACTIONS)[number];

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

export const clearProfileInputSchema = z.object({
  reportId: z.uuid(),
  fields: z
    .array(z.enum(PROFILE_FIELDS))
    .min(1)
    .max(PROFILE_FIELDS.length)
    .refine((v) => new Set(v).size === v.length, "Campo repetido."),
  reason: z.string().trim().min(1).max(MODERATION_REASON_MAX_LENGTH),
});

export type ClearProfileInput = z.infer<typeof clearProfileInputSchema>;

export type ContestStatus = "open" | "upheld" | "reversed";

// Sanções sobre a conta (#801, parte da moderação #89). `warn` só avisa;
// `suspend` restringe por um prazo fixo; `ban` é permanente. Valem para a
// permissão `sanctions`; só `admin` aplica ou desfaz `ban`.
export const SANCTION_KINDS = ["warn", "suspend", "ban"] as const;

export type SanctionKind = (typeof SANCTION_KINDS)[number];

// Prazos da suspensão, em dias (decisão de 2026-12-12). Mudar o prazo exige
// mudar o `CHECK` de `account_sanctions` e a função do banco, por migration.
export const SUSPENSION_DAYS = [1, 7, 30] as const;

export type SuspensionDays = (typeof SUSPENSION_DAYS)[number];

// Uma sanção com mais tempo que isto sem reincidência deixa de contar como
// reincidência no histórico mostrado a quem modera.
export const SANCTION_REPEAT_WINDOW_DAYS = 365;

export const sanctionApplyInputSchema = z
  .object({
    userId: z.uuid(),
    kind: z.enum(SANCTION_KINDS),
    // Só a suspensão tem prazo.
    days: z
      .number()
      .int()
      .refine((d): d is SuspensionDays =>
        (SUSPENSION_DAYS as readonly number[]).includes(d),
      )
      .optional(),
    // Denúncia que originou a sanção; sem ela a sanção vai direto ao perfil.
    reportId: z.uuid().optional(),
    reason: z.string().trim().min(1).max(MODERATION_REASON_MAX_LENGTH),
  })
  .refine((v) => (v.kind === "suspend") === (v.days !== undefined), {
    message: "Só a suspensão tem prazo, e ela exige um.",
    path: ["days"],
  });

export type SanctionApplyInput = z.infer<typeof sanctionApplyInputSchema>;

export const sanctionLiftInputSchema = z.object({
  sanctionId: z.uuid(),
  reason: z.string().trim().min(1).max(MODERATION_REASON_MAX_LENGTH),
});

export type SanctionLiftInput = z.infer<typeof sanctionLiftInputSchema>;

// Estado de restrição de quem está logado: `banned` não entra; `suspended`
// entra e lê, mas não escreve em público.
export type RestrictionKind = "suspended" | "banned";

// Busca de conta para sancionar sem denúncia (#963): o nome de usuário inteiro,
// com ou sem o `@` inicial. O teto só barra entrada absurda (o nome de usuário
// tem até 20 caracteres).
export const sanctionAccountQuerySchema = z.string().trim().min(1).max(50);
