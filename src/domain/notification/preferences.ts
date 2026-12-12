import {
  setNotificationPreferenceInputSchema,
  type NotificationPreferences,
} from "@/contracts/notification";
import { fail, ok, type Result } from "../result";
import type { NotificationRepository } from "./ports";

type Deps = {
  notifications: Pick<NotificationRepository, "getPreferences" | "setPreference">;
};

// Valor que vale hoje para cada tipo opcional (sem escolha gravada = ligado).
export function getNotificationPreferences(
  deps: Deps,
): Promise<NotificationPreferences> {
  return deps.notifications.getPreferences();
}

// Liga ou desliga um tipo opcional (#827). Tipo fixo ou desconhecido é recusado
// aqui e, de novo, pelo banco.
export async function setNotificationPreference(
  deps: Deps,
  input: unknown,
): Promise<Result<NotificationPreferences, "INVALID_INPUT">> {
  const parsed = setNotificationPreferenceInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Pedido inválido.");
  await deps.notifications.setPreference(
    parsed.data.type,
    parsed.data.enabled,
  );
  return ok(await deps.notifications.getPreferences());
}
