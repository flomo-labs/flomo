import { z } from "zod";
import { featureKeySchema } from "./early-access";

// Feedback e sinais de uso do acesso antecipado (#645). Regras em
// docs/regras-de-negocio.md, seção Acesso antecipado.

export const FEEDBACK_KINDS = ["card", "button"] as const;
export const WEEKLY_USE_ANSWERS = ["yes", "maybe", "no"] as const;
export const USAGE_EVENTS = [
  "activated",
  "completed",
  "abandoned",
  "undone",
] as const;
export const FEEDBACK_COMMENT_MAX = 1000;

export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];
export type WeeklyUseAnswer = (typeof WEEKLY_USE_ANSWERS)[number];
export const usageEventSchema = z.enum(USAGE_EVENTS);
export type UsageEvent = z.infer<typeof usageEventSchema>;

// O cartão pede a nota. Pelo botão ela é opcional, mas vai a nota ou o texto.
export const submitFeedbackInputSchema = z
  .object({
    featureKey: featureKeySchema,
    kind: z.enum(FEEDBACK_KINDS),
    rating: z.number().int().min(1).max(5).optional(),
    comment: z
      .string()
      .trim()
      .max(FEEDBACK_COMMENT_MAX)
      .transform((value) => value || undefined)
      .optional(),
    wouldUseWeekly: z.enum(WEEKLY_USE_ANSWERS).optional(),
    // Código da resposta fixa da pergunta própria da funcionalidade.
    extraAnswer: z
      .string()
      .regex(/^[a-z][a-z0-9_-]{0,39}$/)
      .optional(),
  })
  .refine((v) =>
    v.kind === "card"
      ? v.rating !== undefined
      : v.rating !== undefined || v.comment !== undefined,
  );
export type SubmitFeedbackInput = z.infer<typeof submitFeedbackInputSchema>;
