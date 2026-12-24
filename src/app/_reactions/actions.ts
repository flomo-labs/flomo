"use server";

import { revalidatePath } from "next/cache";
import { getCast } from "@/app/_catalog/gateway";
import { fail, type Result } from "@/domain/result";
import {
  addReaction,
  removeReaction,
  removeVote,
  voteCharacter,
  type ReactionErrorCode,
} from "@/domain/reaction/item-reactions";
import type { ReactionDeps } from "@/domain/reaction/ports";
import { withUser } from "@/infra/db/client";
import { createLibraryRepository } from "@/infra/db/library-repository";
import { createReactionRepository } from "@/infra/db/reaction-repository";
import { getCurrentUser } from "../_auth/session";
import {
  ACCOUNT_RESTRICTED,
  guardRestriction,
} from "../_moderation/restriction-guard";

// Camada fina (ADR-004): resolve o usuário, chama o caso de uso dentro do
// `withUser` (RLS) e atualiza as páginas. A regra fica em
// domain/reaction/item-reactions.ts. Cada ação confere o login por conta própria:
// Server Actions aceitam POST direto, não só os botões da tela.

export type ReactionActionResult = Result<
  Record<string, never>,
  ReactionErrorCode | "UNAUTHENTICATED" | typeof ACCOUNT_RESTRICTED
>;

type UseCase = (
  deps: {
    reactions: ReturnType<typeof createReactionRepository>;
    library: ReturnType<typeof createLibraryRepository>;
    findCast: ReactionDeps["findCast"];
  },
  user: { id: string },
  input: unknown,
) => Promise<Result<unknown, ReactionErrorCode>>;

async function run(
  useCase: UseCase,
  input: unknown,
): Promise<ReactionActionResult> {
  const user = await getCurrentUser();
  if (!user) {
    return fail("UNAUTHENTICATED", "Sua sessão expirou. Entre de novo.");
  }
  const result = await guardRestriction(user, () =>
    withUser(user.claims, (tx) =>
      useCase(
        {
          reactions: createReactionRepository(tx),
          library: createLibraryRepository(tx),
          findCast: async (scope) => {
            const cast = await getCast(scope).catch(() => null);
            return cast?.ok
              ? cast.value.map((m) => ({
                  personId: m.personId,
                  personName: m.name,
                  character: m.character,
                }))
              : null;
          },
        },
        { id: user.id },
        input,
      ),
    ),
  );
  if (!result.ok) return result;
  revalidatePath("/titulo/[id]", "page");
  revalidatePath("/episodio/[id]", "page");
  return { ok: true, value: {} };
}

export async function reactToItem(input: unknown) {
  return run(addReaction, input);
}

export async function removeReactionFromItem(input: unknown) {
  return run(removeReaction, input);
}

export async function voteFavoriteCharacter(input: unknown) {
  return run(voteCharacter, input);
}

export async function removeFavoriteCharacter(input: unknown) {
  return run(removeVote, input);
}
