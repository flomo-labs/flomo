import "server-only";
import { cache } from "react";
import {
  getMyReactions,
  getReactionCounts,
} from "@/domain/reaction/item-reactions";
import type { MyReactions, ReactionCounts } from "@/domain/reaction/ports";
import { withUser } from "@/infra/db/client";
import { createLibraryRepository } from "@/infra/db/library-repository";
import { createReactionRepository } from "@/infra/db/reaction-repository";
import { getCurrentUser } from "../_auth/session";

export type ReactionTargetInput = { episodeId: string } | { titleId: string };

// O que o usuário marcou no item e as contagens de todos, lidos numa
// transação só. `null` sem login ou se não der para ler: a tela só omite.
export const getReactionState = cache(
  async (
    key: string,
  ): Promise<{ mine: MyReactions; counts: ReactionCounts } | null> => {
    const user = await getCurrentUser();
    if (!user) return null;
    // `key` é `episodio:<id>` ou `filme:<id>`: argumento primitivo para o
    // `cache` do React reaproveitar a leitura na mesma requisição.
    const [kind, id] = key.split(":");
    const target: ReactionTargetInput =
      kind === "episodio" ? { episodeId: id } : { titleId: id };
    try {
      return await withUser(user.claims, async (tx) => {
        const deps = {
          reactions: createReactionRepository(tx),
          library: createLibraryRepository(tx),
        };
        const [mine, counts] = await Promise.all([
          getMyReactions(deps, { id: user.id }, target),
          getReactionCounts(deps, { id: user.id }, target),
        ]);
        return mine.ok && counts.ok
          ? { mine: mine.value, counts: counts.value }
          : null;
      });
    } catch (error) {
      console.error("Falha ao ler as reações:", error);
      return null;
    }
  },
);
