import { z } from "zod";
import { handleSchema } from "./profile";

// Entradas dos casos de uso do acesso antecipado (#449). Regras em
// docs/regras-de-negocio.md, seção Acesso antecipado.

// Chave da funcionalidade, a mesma do CHECK de `early_access_features`.
export const FEATURE_KEY_FORMAT = /^[a-z][a-z0-9-]{1,39}$/;
export const featureKeySchema = z.string().regex(FEATURE_KEY_FORMAT);

export const FEATURE_STATES = ["off", "early_access", "all"] as const;
export const featureStateSchema = z.enum(FEATURE_STATES);
export type FeatureState = z.infer<typeof featureStateSchema>;

export const createFeatureInputSchema = z.object({
  key: featureKeySchema,
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().min(1).max(300).optional(),
});

export const setFeatureStateInputSchema = z.object({
  key: featureKeySchema,
  state: featureStateSchema,
});

// Liberar alguém: por handle ou por e-mail (um dos dois).
export const grantAccessInputSchema = z.union([
  z.object({ handle: handleSchema }),
  z.object({ email: z.string().trim().toLowerCase().pipe(z.email()) }),
]);

export const revokeAccessInputSchema = z.object({ userId: z.uuid() });

export const REQUEST_DECISIONS = ["approved", "denied"] as const;
export const decideRequestInputSchema = z.object({
  userId: z.uuid(),
  decision: z.enum(REQUEST_DECISIONS),
});

export const INVITE_MAX_USES_LIMIT = 1000;
export const createInviteCodeInputSchema = z.object({
  maxUses: z.number().int().min(1).max(INVITE_MAX_USES_LIMIT),
  // Validade opcional, em formato ISO 8601.
  expiresAt: z.iso
    .datetime({ offset: true })
    .transform((value) => new Date(value))
    .refine((date) => date.getTime() > Date.now(), {
      message: "A validade precisa ser no futuro.",
    })
    .optional(),
});

export const deactivateInviteCodeInputSchema = z.object({
  codeId: z.uuid(),
});

// Código de convite: 12 letras e números, mostrado em grupos de 4. Quem
// digita pode usar minúsculas, espaços e hífens; o resgate compara só a forma
// normalizada (maiúsculas, sem separadores).
export const INVITE_CODE_LENGTH = 12;

export function normalizeInviteCode(code: string): string {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export const redeemInviteCodeInputSchema = z.object({
  code: z
    .string()
    .max(64)
    .transform(normalizeInviteCode)
    .pipe(z.string().length(INVITE_CODE_LENGTH)),
});
