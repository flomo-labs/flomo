import { z } from "zod";

// E-mails que a pessoa liga e desliga em Configurações > Notificações (#829).
// Os da moderação são fixos e não entram aqui.
export const EMAIL_PREFERENCE_KEYS = [
  "follow_request",
  "announcements",
] as const;

export type EmailPreferenceKey = (typeof EMAIL_PREFERENCE_KEYS)[number];

export type EmailPreferences = Record<EmailPreferenceKey, boolean>;

export const setEmailPreferenceInputSchema = z.object({
  key: z.enum(EMAIL_PREFERENCE_KEYS),
  enabled: z.boolean(),
});
