import {
  friendShelfInputSchema,
  titleFriendsInputSchema,
} from "@/contracts/friend-shelves";
import { fail, ok, type Result } from "../result";
import type { AuthenticatedUser } from "../user";
import type {
  FriendShelfDeps,
  FriendShelfItem,
  TitleFriends,
} from "./friend-shelves-ports";

// Quem aparece e o que cada pessoa compartilha mora no banco
// (`app.friend_shelf`, `app.title_friends`); aqui só se valida o pedido.
export async function listFriendShelf(
  deps: FriendShelfDeps,
  _user: AuthenticatedUser,
  input: unknown,
): Promise<Result<{ items: FriendShelfItem[] }, "INVALID_INPUT">> {
  const parsed = friendShelfInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Pedido inválido.");
  return ok({ items: await deps.shelves.shelf(parsed.data) });
}

export async function listTitleFriends(
  deps: FriendShelfDeps,
  _user: AuthenticatedUser,
  input: unknown,
): Promise<Result<TitleFriends, "INVALID_INPUT">> {
  const parsed = titleFriendsInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Pedido inválido.");
  return ok(await deps.shelves.titleFriends(parsed.data));
}
