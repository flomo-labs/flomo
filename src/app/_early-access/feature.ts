import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { isFeatureEnabled } from "@/domain/early-access/early-access";
import { createEarlyAccessRepository } from "@/infra/db/early-access-repository";
import { withUser } from "@/infra/db/client";
import { getCurrentUser } from "../_auth/session";

// Funcionalidade liberada para quem faz a requisição? Visitante e chave
// desconhecida dão `false` (a decisão é do banco). Uma consulta por chave em
// cada requisição.
export const featureEnabled = cache(async (key: string): Promise<boolean> => {
  const user = await getCurrentUser();
  if (!user) return false;
  return withUser(user.claims, (tx) =>
    isFeatureEnabled(
      { earlyAccess: createEarlyAccessRepository(tx) },
      { id: user.id },
      key,
    ),
  );
});

// Para a página de uma funcionalidade em teste: sem liberação, cai em "não
// encontrado". Botões e itens de menu usam `featureEnabled` para nem aparecer.
export async function requireFeature(key: string): Promise<void> {
  if (!(await featureEnabled(key))) notFound();
}
