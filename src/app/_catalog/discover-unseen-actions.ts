"use server";

import { getCurrentUser } from "../_auth/session";
import { loadDiscoverUnseen } from "../_library/queries";

// Próximo trecho do Descobrir sem o que já foi visto (#418). Server Actions
// aceitam POST direto, então o login é conferido aqui e a entrada é validada
// pelo caso de uso do catálogo. `null` quando não dá para carregar.
export async function loadMoreUnseen(input: Record<string, unknown>) {
  const user = await getCurrentUser();
  if (!user) return null;
  const result = await loadDiscoverUnseen(user, input);
  if (!result) return null;
  const { items, nextPage, cut } = result;
  return { items, nextPage, cut };
}
