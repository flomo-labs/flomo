import { z } from "zod";

// Privacidade da atividade dos amigos (#719, ADR-005). `null` num interruptor
// = padrão pela idade (ligado a partir dos 18 anos). A data de nascimento só
// o dono vê e nunca sai da conta.
export const ACTIVITY_SHARE_KEYS = [
  "watched",
  "ratings",
  "likes",
  "comments",
] as const;
export type ActivityShareKey = (typeof ACTIVITY_SHARE_KEYS)[number];

export const MIN_BIRTH_DATE = "1900-01-01";

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida.")
  .refine((s) => {
    const d = new Date(`${s}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s);
  }, "Data inválida.")
  .refine((s) => s >= MIN_BIRTH_DATE, "Data inválida.");

export const activityPrivacySchema = z.object({
  birthDate: isoDate.nullable(),
  watched: z.boolean().nullable(),
  ratings: z.boolean().nullable(),
  likes: z.boolean().nullable(),
  comments: z.boolean().nullable(),
});
export type ActivityPrivacy = z.infer<typeof activityPrivacySchema>;

export type EffectiveSharing = Record<ActivityShareKey, boolean>;

// O que a tela envia ao salvar: a data (vazia = sem data) e o que a pessoa
// quer compartilhar de fato (verdadeiro ou falso nos quatro).
export const saveActivityPrivacyInputSchema = z.object({
  birthDate: z.union([isoDate, z.literal("")]).transform((v) => v || null),
  watched: z.boolean(),
  ratings: z.boolean(),
  likes: z.boolean(),
  comments: z.boolean(),
});
export type SaveActivityPrivacyInput = z.input<
  typeof saveActivityPrivacyInputSchema
>;
