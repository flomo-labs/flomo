import {
  setEmailPreferenceInputSchema,
  type EmailPreferences,
} from "@/contracts/email-preference";
import { isAdult } from "../privacy/activity-sharing";
import { fail, ok, type Result } from "../result";
import type { EmailPreferenceRepository } from "./ports";

type Deps = { preferences: EmailPreferenceRepository };

export type EmailPreferencesView = {
  hasBirthDate: boolean;
  // Os e-mails que se desligam só vão a maiores de 18 anos (#828, #783).
  eligible: boolean;
  values: EmailPreferences;
};

// O que vale hoje (#829). As duas escolhas são independentes, e sem escolha
// própria o pedido de seguir vale como ligado.
export async function getEmailPreferences(
  deps: Deps,
  birthDate: string | null,
  today: string,
): Promise<EmailPreferencesView> {
  const announcements = await deps.preferences.getAnnouncements();
  const followRequest = await deps.preferences.getFollowRequest();
  return {
    hasBirthDate: birthDate !== null,
    eligible: isAdult(birthDate, today),
    values: {
      announcements,
      follow_request: followRequest ?? true,
    },
  };
}

export async function setEmailPreference(
  deps: Deps,
  input: unknown,
): Promise<Result<null, "INVALID_INPUT">> {
  const parsed = setEmailPreferenceInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Pedido inválido.");
  const { key, enabled } = parsed.data;
  if (key === "announcements") {
    await deps.preferences.setAnnouncements(enabled);
  } else {
    await deps.preferences.setFollowRequest(enabled);
  }
  return ok(null);
}
