import { friendActivityInputSchema } from "@/contracts/friend-activity";
import { fail, ok, type Result } from "../result";
import type { AuthenticatedUser } from "../user";
import type { FriendActivityDeps, FriendActivityEvent } from "./ports";

// Uma página da atividade de quem o usuário segue. A regra de quem aparece e
// do que cada pessoa compartilha mora no banco (`app.friend_activity`); aqui só
// se valida o pedido.
export async function listFriendActivity(
  deps: FriendActivityDeps,
  _user: AuthenticatedUser,
  input: unknown,
): Promise<Result<{ events: FriendActivityEvent[] }, "INVALID_INPUT">> {
  const parsed = friendActivityInputSchema.safeParse(input ?? {});
  if (!parsed.success) return fail("INVALID_INPUT", "Pedido inválido.");
  const { limit, after } = parsed.data;
  return ok({ events: await deps.activity.list({ limit, after }) });
}
