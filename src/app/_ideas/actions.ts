"use server";

import { revalidatePath } from "next/cache";
import {
  deleteMyIdea,
  findSimilarIdeas,
  getIdea,
  listIdeas,
  listMyIdeas,
  loadIdeaQueue,
  mergeIdeas,
  reorderIdeas,
  reviewIdea,
  suggestIdea,
  unvoteIdea,
  voteIdea,
  type IdeaErrorCode,
} from "@/domain/idea/idea";
import type {
  Idea,
  IdeaDetail,
  MyIdea,
  SimilarIdea,
  VoteState,
} from "@/domain/idea/ports";
import { fail, ok, type Result } from "@/domain/result";
import { getDb, withUser } from "@/infra/db/client";
import { createIdeaRepository } from "@/infra/db/idea-repository";
import { getCurrentUser } from "../_auth/session";
import {
  ACCOUNT_RESTRICTED,
  guardRestriction,
} from "../_moderation/restriction-guard";

// Camada fina (ADR-004): resolve o usuário e chama o caso de uso. Leitura
// pública (lista e detalhe) funciona sem login; o resto confere o login por
// conta própria, porque Server Actions aceitam POST direto. A regra fica em
// domain/idea/idea.ts e a decisão final, no banco (migrations 0082 e 0090).

type Unauthenticated = "UNAUTHENTICATED";
const EXPIRED = "Sua sessão expirou. Entre de novo.";
const ROUTE = "/em-breve";

export type IdeaActionResult<T> = Result<
  T,
  IdeaErrorCode | Unauthenticated | typeof ACCOUNT_RESTRICTED
>;

export async function listIdeasAction(
  input: unknown,
): Promise<
  Result<{ items: Idea[]; nextCursor: string | null }, "INVALID_INPUT">
> {
  const user = await getCurrentUser();
  // Logado, para saber em quais a pessoa já votou; visitante lê pelo cliente
  // do app (`voted` sempre falso).
  return user
    ? withUser(user.claims, (tx) =>
        listIdeas({ ideas: createIdeaRepository(tx) }, input),
      )
    : listIdeas({ ideas: createIdeaRepository(getDb()) }, input);
}

export async function getIdeaAction(
  id: unknown,
): Promise<Result<IdeaDetail, "INVALID_INPUT" | "NOT_FOUND">> {
  const user = await getCurrentUser();
  return user
    ? withUser(user.claims, (tx) =>
        getIdea({ ideas: createIdeaRepository(tx) }, id),
      )
    : getIdea({ ideas: createIdeaRepository(getDb()) }, id);
}

export async function listMyIdeasAction(): Promise<
  Result<MyIdea[], Unauthenticated>
> {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHENTICATED", EXPIRED);
  return ok(
    await withUser(user.claims, (tx) =>
      listMyIdeas({ ideas: createIdeaRepository(tx) }),
    ),
  );
}

export async function findSimilarIdeasAction(
  input: unknown,
): Promise<IdeaActionResult<SimilarIdea[]>> {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHENTICATED", EXPIRED);
  return withUser(user.claims, (tx) =>
    findSimilarIdeas(
      { ideas: createIdeaRepository(tx) },
      { id: user.id },
      input,
    ),
  );
}

export async function suggestIdeaAction(
  input: unknown,
): Promise<IdeaActionResult<{ id: string; created: boolean }>> {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHENTICATED", EXPIRED);
  const result = await guardRestriction(user, () =>
    withUser(user.claims, (tx) =>
      suggestIdea({ ideas: createIdeaRepository(tx) }, { id: user.id }, input),
    ),
  );
  if (result.ok) revalidatePath(ROUTE);
  return result;
}

async function vote(
  action: typeof voteIdea,
  id: unknown,
): Promise<IdeaActionResult<VoteState>> {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHENTICATED", EXPIRED);
  return guardRestriction(user, () =>
    withUser(user.claims, (tx) =>
      action({ ideas: createIdeaRepository(tx) }, { id: user.id }, id),
    ),
  );
}

export async function voteIdeaAction(id: unknown) {
  return vote(voteIdea, id);
}

export async function unvoteIdeaAction(id: unknown) {
  return vote(unvoteIdea, id);
}

export async function deleteMyIdeaAction(
  id: unknown,
): Promise<IdeaActionResult<Record<string, never>>> {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHENTICATED", EXPIRED);
  const result = await withUser(user.claims, (tx) =>
    deleteMyIdea({ ideas: createIdeaRepository(tx) }, { id: user.id }, id),
  );
  if (result.ok) revalidatePath(ROUTE);
  return result;
}

// Moderação (permissão `ideas`): o banco confere.
async function moderate(
  action: typeof reviewIdea,
  input: unknown,
): Promise<IdeaActionResult<Record<string, never>>> {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHENTICATED", EXPIRED);
  const result = await withUser(user.claims, (tx) =>
    action({ ideas: createIdeaRepository(tx) }, { id: user.id }, input),
  );
  if (result.ok) {
    revalidatePath(ROUTE);
    revalidatePath("/admin/ideias");
  }
  return result;
}

export async function reviewIdeaAction(input: unknown) {
  return moderate(reviewIdea, input);
}

export async function mergeIdeasAction(input: unknown) {
  return moderate(mergeIdeas, input);
}

export async function reorderIdeasAction(input: unknown) {
  return moderate(reorderIdeas, input);
}

export async function loadIdeaQueueAction(input: unknown) {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHENTICATED" as const, EXPIRED);
  return withUser(user.claims, (tx) =>
    loadIdeaQueue({ ideas: createIdeaRepository(tx) }, { id: user.id }, input),
  );
}
