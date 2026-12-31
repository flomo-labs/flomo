import {
  resolveDiscoverOrder,
  saveDiscoverPreferencesInputSchema,
  storedDiscoverPreferencesSchema,
  type DiscoverPreferences,
} from "@/contracts/discover-preferences";
import { fail, ok, type Result } from "../result";
import type { AuthenticatedUser } from "../user";

export type DiscoverPreferencesRepository = {
  find(userId: string): Promise<{ order: string[]; hidden: string[] } | null>;
  save(userId: string, preferences: DiscoverPreferences): Promise<void>;
  remove(userId: string): Promise<void>;
};

type Deps = { preferences: DiscoverPreferencesRepository };

// Ordem com todas as listas e nada oculto.
export function defaultDiscoverPreferences(): DiscoverPreferences {
  return { order: resolveDiscoverOrder([]), hidden: [] };
}

// Ordem completa (lista nova no fim, visível) e ocultas, já sem ids que não
// existem mais. Visitante (`null`) recebe o padrão sem consultar o banco.
export async function getDiscoverPreferences(
  deps: Deps,
  user: AuthenticatedUser | null,
): Promise<DiscoverPreferences> {
  if (!user) return defaultDiscoverPreferences();
  const stored = await deps.preferences.find(user.id);
  if (!stored) return defaultDiscoverPreferences();
  const { order, hidden } = storedDiscoverPreferencesSchema.parse(stored);
  return { order: resolveDiscoverOrder(order), hidden };
}

export async function saveDiscoverPreferences(
  deps: Deps,
  user: AuthenticatedUser,
  input: unknown,
): Promise<Result<DiscoverPreferences, "INVALID_INPUT">> {
  const parsed = saveDiscoverPreferencesInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Preferência inválida.");
  await deps.preferences.save(user.id, parsed.data);
  return ok({
    order: resolveDiscoverOrder(parsed.data.order),
    hidden: parsed.data.hidden,
  });
}

// "Restaurar padrão" apaga a linha.
export async function resetDiscoverPreferences(
  deps: Deps,
  user: AuthenticatedUser,
): Promise<DiscoverPreferences> {
  await deps.preferences.remove(user.id);
  return defaultDiscoverPreferences();
}
