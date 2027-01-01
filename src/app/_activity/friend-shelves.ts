import "server-only";
import { cache } from "react";
import type { FriendShelfKind } from "@/contracts/friend-shelves";
import { listFriendShelf } from "@/domain/activity/friend-shelves";
import { BROWSE_SHELF_SIZE } from "@/domain/catalog/types";
import type { FriendShelfItem } from "@/domain/activity/friend-shelves-ports";
import { withUser } from "@/infra/db/client";
import { createFriendShelfRepository } from "@/infra/db/friend-shelves-repository";
import { getCurrentUser } from "../_auth/session";

export type FriendShelves = Record<FriendShelfKind, FriendShelfItem[]>;

// As três prateleiras de amigos do Descobrir (#723), lidas uma vez por
// requisição e numa só conexão. O banco decide quem aparece (vínculo, bloqueio,
// interruptores, acesso antecipado): sem login, sem a funcionalidade liberada
// ou com erro, tudo volta vazio e as prateleiras somem.
export const getFriendShelves = cache(async (): Promise<FriendShelves> => {
  const empty: FriendShelves = { watched: [], trending: [], rated: [] };
  const user = await getCurrentUser();
  if (!user) return empty;
  try {
    return await withUser(user.claims, async (tx) => {
      const deps = { shelves: createFriendShelfRepository(tx) };
      const out = { ...empty };
      for (const kind of ["watched", "trending", "rated"] as const) {
        const result = await listFriendShelf(
          deps,
          { id: user.id },
          { kind, limit: BROWSE_SHELF_SIZE },
        );
        if (result.ok) out[kind] = result.value.items;
      }
      return out;
    });
  } catch (error) {
    console.error("Falha ao ler as prateleiras de amigos:", error);
    return empty;
  }
});
