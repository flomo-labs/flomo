"use server";

import { revalidatePath } from "next/cache";
import { setNotificationPreference } from "@/domain/notification/preferences";
import { withUser } from "@/infra/db/client";
import { createNotificationRepository } from "@/infra/db/notification-repository";
import { getCurrentUser } from "../_auth/session";

// Camada fina (ADR-004): salva um interruptor na hora da mudança. Vale para
// todos (sem acesso antecipado).
export async function setNotificationPreferenceAction(
  type: string,
  enabled: boolean,
): Promise<{ ok: boolean }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false };
  try {
    const result = await withUser(user.claims, (tx) =>
      setNotificationPreference(
        { notifications: createNotificationRepository(tx) },
        { type, enabled },
      ),
    );
    if (!result.ok) return { ok: false };
  } catch {
    return { ok: false };
  }
  revalidatePath("/configuracoes/notificacoes");
  return { ok: true };
}
