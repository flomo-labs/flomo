import "server-only";
import { getActivityPrivacy } from "@/domain/privacy/activity-privacy";
import { withUser } from "@/infra/db/client";
import { createActivityPrivacyRepository } from "@/infra/db/activity-privacy-repository";
import type { CurrentUser } from "../_auth/session";
import { today } from "./today";

// Leitura para Configurações > Privacidade (as escritas ficam em actions.ts).
export async function loadActivityPrivacy(user: CurrentUser) {
  return withUser(user.claims, (tx) =>
    getActivityPrivacy(
      { privacy: createActivityPrivacyRepository(tx) },
      { id: user.id },
      today(),
    ),
  );
}
