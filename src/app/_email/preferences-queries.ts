import "server-only";
import { getEmailPreferences } from "@/domain/email/preferences";
import { withUser } from "@/infra/db/client";
import { createActivityPrivacyRepository } from "@/infra/db/activity-privacy-repository";
import { createEmailPreferenceRepository } from "@/infra/db/email-preference-repository";
import type { CurrentUser } from "../_auth/session";
import { today } from "../_privacy/today";

// Leitura da seção de e-mail em Configurações > Notificações (#829).
export function loadEmailPreferences(user: CurrentUser) {
  return withUser(user.claims, async (tx) => {
    const privacy = await createActivityPrivacyRepository(tx).find(user.id);
    return getEmailPreferences(
      { preferences: createEmailPreferenceRepository(tx) },
      privacy?.birthDate ?? null,
      today(),
    );
  });
}
