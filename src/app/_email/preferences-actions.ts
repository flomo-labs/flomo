"use server";

import { revalidatePath } from "next/cache";
import { setEmailPreference } from "@/domain/email/preferences";
import { withUser } from "@/infra/db/client";
import { createEmailPreferenceRepository } from "@/infra/db/email-preference-repository";
import { getCurrentUser } from "../_auth/session";

// Camada fina (ADR-004): salva um interruptor de e-mail na hora da mudança.
export async function setEmailPreferenceAction(
  key: string,
  enabled: boolean,
): Promise<{ ok: boolean }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false };
  try {
    const result = await withUser(user.claims, (tx) =>
      setEmailPreference(
        { preferences: createEmailPreferenceRepository(tx) },
        { key, enabled },
      ),
    );
    if (!result.ok) return { ok: false };
  } catch {
    return { ok: false };
  }
  revalidatePath("/configuracoes/notificacoes");
  return { ok: true };
}
