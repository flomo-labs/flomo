import { z } from "zod";

// Entrada do caso de uso de denunciar (#795, parte da moderação #89). Regras em
// docs/regras-de-negocio.md, seção Moderação e segurança entre usuários.

export const REPORT_TARGET_TYPES = ["comment", "profile"] as const;
export const reportTargetTypeSchema = z.enum(REPORT_TARGET_TYPES);
export type ReportTargetType = z.infer<typeof reportTargetTypeSchema>;

// Motivos da lista fixa, os mesmos do CHECK de `reports`.
export const REPORT_REASONS = [
  "spam",
  "harassment",
  "hate",
  "sexual",
  "violence",
  "other",
] as const;
export const reportReasonSchema = z.enum(REPORT_REASONS);
export type ReportReason = z.infer<typeof reportReasonSchema>;

export const REPORT_STATUSES = ["open", "resolved", "dismissed"] as const;

export const REPORT_DETAILS_MAX_LENGTH = 500;

export const submitReportInputSchema = z.object({
  targetType: reportTargetTypeSchema,
  targetId: z.uuid(),
  reason: reportReasonSchema,
  // Texto livre curto e opcional; só espaços vale como vazio.
  details: z
    .string()
    .trim()
    .max(REPORT_DETAILS_MAX_LENGTH)
    .transform((value) => (value === "" ? undefined : value))
    .optional(),
});
