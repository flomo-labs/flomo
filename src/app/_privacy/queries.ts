import "server-only";
import { getActivityPrivacy } from "@/domain/privacy/activity-privacy";
import { withUser } from "@/infra/db/client";
import { getLibraryPrivacy } from "@/domain/privacy/library-privacy";
import { createLibraryPrivacyRepository } from "@/infra/db/library-privacy-repository";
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

// Interruptores da biblioteca no perfil (#760).
export async function loadLibraryPrivacy(user: CurrentUser) {
  return withUser(user.claims, (tx) =>
    getLibraryPrivacy(
      { privacy: createLibraryPrivacyRepository(tx) },
      { id: user.id },
      today(),
    ),
  );
}
