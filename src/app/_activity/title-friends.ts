import "server-only";
import { cache } from "react";
import { listTitleFriends } from "@/domain/activity/friend-shelves";
import type { TitleFriends } from "@/domain/activity/friend-shelves-ports";
import { withUser } from "@/infra/db/client";
import { createFriendShelfRepository } from "@/infra/db/friend-shelves-repository";
import { getCurrentUser } from "../_auth/session";

// Amigos que assistiram o título (#724), lidos uma vez por requisição. O banco
// decide quem aparece (vínculo, bloqueio, interruptores, acesso antecipado);
// sem login, com a funcionalidade desligada ou com erro, volta `null` e o bloco
// some (não é essencial para a página).
export const getTitleFriends = cache(
  async (titleId: string): Promise<TitleFriends | null> => {
    const user = await getCurrentUser();
    if (!user) return null;
    try {
      const result = await withUser(user.claims, (tx) =>
        listTitleFriends(
          { shelves: createFriendShelfRepository(tx) },
          { id: user.id },
          { titleId, limit: 12 },
        ),
      );
      return result.ok && result.value.total > 0 ? result.value : null;
    } catch (error) {
      console.error("Falha ao ler os amigos do título:", error);
      return null;
    }
  },
);
