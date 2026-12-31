"use server";

import { revalidatePath } from "next/cache";
import type { DiscoverPreferences } from "@/contracts/discover-preferences";
import {
  defaultDiscoverPreferences,
  getDiscoverPreferences,
  resetDiscoverPreferences,
  saveDiscoverPreferences,
} from "@/domain/catalog/discover-preferences";
import { fail, ok, type Result } from "@/domain/result";
import { withUser } from "@/infra/db/client";
import { createDiscoverPreferencesRepository } from "@/infra/db/discover-preferences-repository";
import { getCurrentUser } from "../_auth/session";

// Ordem e listas ocultas do Descobrir (#112). Camada fina (ADR-004): a tela de
// personalização (#113) é quem chama.

const SESSION_EXPIRED = "Sua sessão expirou. Entre de novo.";

export async function loadDiscoverPreferences(): Promise<DiscoverPreferences> {
  const user = await getCurrentUser();
  if (!user) return defaultDiscoverPreferences();
  return withUser(user.claims, (tx) =>
    getDiscoverPreferences(
      { preferences: createDiscoverPreferencesRepository(tx) },
      user,
    ),
  );
}

export async function saveDiscoverPreferencesAction(
  input: unknown,
): Promise<Result<DiscoverPreferences, "INVALID_INPUT" | "UNAUTHENTICATED">> {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHENTICATED", SESSION_EXPIRED);
  const result = await withUser(user.claims, (tx) =>
    saveDiscoverPreferences(
      { preferences: createDiscoverPreferencesRepository(tx) },
      user,
      input,
    ),
  );
  if (result.ok) revalidatePath("/descobrir");
  return result;
}

export async function resetDiscoverPreferencesAction(): Promise<
  Result<DiscoverPreferences, "UNAUTHENTICATED">
> {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHENTICATED", SESSION_EXPIRED);
  const preferences = await withUser(user.claims, (tx) =>
    resetDiscoverPreferences(
      { preferences: createDiscoverPreferencesRepository(tx) },
      user,
    ),
  );
  revalidatePath("/descobrir");
  return ok(preferences);
}
