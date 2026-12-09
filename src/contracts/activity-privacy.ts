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

// Ações da tela: a data de nascimento (vazia = apagar) e um interruptor por
// vez, salvo na hora em que a pessoa o muda.
export const saveBirthDateInputSchema = z.object({
  birthDate: z.union([isoDate, z.literal("")]).transform((v) => v || null),
});
export type SaveBirthDateInput = z.input<typeof saveBirthDateInputSchema>;

export const setActivityShareInputSchema = z.object({
  key: z.enum(ACTIVITY_SHARE_KEYS),
  value: z.boolean(),
});
export type SetActivityShareInput = z.input<typeof setActivityShareInputSchema>;
