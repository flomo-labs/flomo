import {
  IDEA_QUEUE_PAGE_SIZE,
  IDEAS_PAGE_SIZE,
  ideaIdSchema,
  ideaQueueInputSchema,
  listIdeasInputSchema,
  mergeIdeaInputSchema,
  reorderIdeasInputSchema,
  reviewIdeaInputSchema,
  similarIdeasInputSchema,
  suggestIdeaInputSchema,
} from "@/contracts/idea";
import { fail, ok, type Result } from "../result";
import type { AuthenticatedUser } from "../user";
import type {
  Idea,
  IdeaDeps,
  IdeaDetail,
  MyIdea,
  QueuedIdea,
  SimilarIdea,
  VoteState,
} from "./ports";
import { RATE_LIMITED_MESSAGE } from "@/contracts/rate-limit";

// Ideias e votação em /em-breve (#265, épica #909). Regras em
// docs/regras-de-negocio.md, seção Ideias e votação. O banco decide (RLS e
// funções `app.idea_*`); aqui se valida a entrada e se traduz a resposta.

export type IdeaErrorCode =
  | "INVALID_INPUT"
  | "NOT_FOUND"
  | "CLOSED"
  | "RATE_LIMITED"
  | "TOO_MANY_PENDING"
  | "LIMITS_NOT_CONFIGURED"
  | "FORBIDDEN";

const NOT_CONFIGURED = "Sugestões e votos indisponíveis no momento.";

// Leitura pública (visitante também): `cursor` é a posição opaca da próxima
// página, devolvida em `nextCursor`.
export async function listIdeas(
  deps: IdeaDeps,
  input: unknown,
): Promise<
  Result<{ items: Idea[]; nextCursor: string | null }, "INVALID_INPUT">
> {
  const parsed = listIdeasInputSchema.safeParse(input ?? {});
  if (!parsed.success) return fail("INVALID_INPUT", "Busca inválida.");
  const { sort, filter, query, cursor } = parsed.data;
  const offset = cursor ? Number(cursor) : 0;
  // Uma a mais que a página, para saber se há próxima.
  const rows = await deps.ideas.list({
    sort,
    filter,
    ...(query === undefined ? {} : { query }),
    limit: IDEAS_PAGE_SIZE + 1,
    offset,
  });
  const items = rows.slice(0, IDEAS_PAGE_SIZE);
  return ok({
    items,
    nextCursor:
      rows.length > IDEAS_PAGE_SIZE ? String(offset + IDEAS_PAGE_SIZE) : null,
  });
}

export async function getIdea(
  deps: IdeaDeps,
  id: unknown,
): Promise<Result<IdeaDetail, "INVALID_INPUT" | "NOT_FOUND">> {
  if (!ideaIdSchema.safeParse(id).success) {
    return fail("INVALID_INPUT", "Ideia inválida.");
  }
  const idea = await deps.ideas.get(id as string);
  return idea ? ok(idea) : fail("NOT_FOUND", "Ideia não encontrada.");
}

export async function listMyIdeas(deps: IdeaDeps): Promise<MyIdea[]> {
  return deps.ideas.mine();
}

export async function findSimilarIdeas(
  deps: IdeaDeps,
  _user: AuthenticatedUser,
  input: unknown,
): Promise<Result<SimilarIdea[], "INVALID_INPUT">> {
  // Título curto demais não tem o que comparar: lista vazia, sem erro (a tela
  // chama a cada tecla).
  const parsed = similarIdeasInputSchema.safeParse(input);
  if (!parsed.success) return ok([]);
  return ok(await deps.ideas.similar(parsed.data.title));
}

// Repetir o título de uma ideia que a pessoa já pode ver não cria nada:
// devolve `created: false` com o id da ideia existente, para a tela levar a
// pessoa a votar nela.
export async function suggestIdea(
  deps: IdeaDeps,
  _user: AuthenticatedUser,
  input: unknown,
): Promise<Result<{ id: string; created: boolean }, IdeaErrorCode>> {
  const parsed = suggestIdeaInputSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      "INVALID_INPUT",
      "Título de 5 a 80 caracteres e descrição de até 500, sem links.",
    );
  }
  const result = await deps.ideas.suggest(parsed.data);
  if (result === "rate_limited")
    return fail("RATE_LIMITED", RATE_LIMITED_MESSAGE);
  if (result === "limit_not_configured") {
    return fail("LIMITS_NOT_CONFIGURED", NOT_CONFIGURED);
  }
  if (result === "too_many_pending") {
    return fail(
      "TOO_MANY_PENDING",
      "Você já tem sugestões aguardando revisão. Espere a análise para enviar outra.",
    );
  }
  return ok({ id: result.id, created: result.outcome === "created" });
}

async function toggleVote(
  deps: IdeaDeps,
  id: unknown,
  action: "vote" | "unvote",
): Promise<Result<VoteState, IdeaErrorCode>> {
  if (!ideaIdSchema.safeParse(id).success) {
    return fail("INVALID_INPUT", "Ideia inválida.");
  }
  const result = await deps.ideas[action](id as string);
  if (result === "not_found") return fail("NOT_FOUND", "Ideia não encontrada.");
  if (result === "rate_limited")
    return fail("RATE_LIMITED", RATE_LIMITED_MESSAGE);
  if (result === "limit_not_configured") {
    return fail("LIMITS_NOT_CONFIGURED", NOT_CONFIGURED);
  }
  if (result.outcome === "closed") {
    return fail("CLOSED", "Esta ideia não aceita mais votos.");
  }
  return ok({ voted: result.voted, voteCount: result.voteCount });
}

// Idempotentes: votar duas vezes não duplica e tirar duas vezes não falha.
export const voteIdea = (
  deps: IdeaDeps,
  _user: AuthenticatedUser,
  id: unknown,
) => toggleVote(deps, id, "vote");
export const unvoteIdea = (
  deps: IdeaDeps,
  _user: AuthenticatedUser,
  id: unknown,
) => toggleVote(deps, id, "unvote");

export async function deleteMyIdea(
  deps: IdeaDeps,
  _user: AuthenticatedUser,
  id: unknown,
): Promise<Result<Record<string, never>, "INVALID_INPUT" | "NOT_FOUND">> {
  if (!ideaIdSchema.safeParse(id).success) {
    return fail("INVALID_INPUT", "Ideia inválida.");
  }
  return (await deps.ideas.deleteOwn(id as string))
    ? ok({})
    : fail("NOT_FOUND", "Só dá para apagar a própria sugestão em análise.");
}

// Moderação (permissão `ideas`): quem decide é o banco; sem a permissão a
// resposta é FORBIDDEN.
export async function reviewIdea(
  deps: IdeaDeps,
  _user: AuthenticatedUser,
  input: unknown,
): Promise<Result<Record<string, never>, IdeaErrorCode>> {
  const parsed = reviewIdeaInputSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      "INVALID_INPUT",
      "Dados inválidos. Recusar pede um motivo curto.",
    );
  }
  const { status, progress, reason } = parsed.data;
  if (
    (progress !== undefined && status !== "in_development") ||
    (status === "declined") !== (reason !== undefined)
  ) {
    return fail(
      "INVALID_INPUT",
      "Dados inválidos. Recusar pede um motivo curto.",
    );
  }
  const result = await deps.ideas.review(parsed.data);
  if (result === "forbidden") {
    return fail("FORBIDDEN", "Você não tem permissão para isto.");
  }
  return result === "ok"
    ? ok({})
    : fail("NOT_FOUND", "Ideia não encontrada ou já fundida.");
}

export async function mergeIdeas(
  deps: IdeaDeps,
  _user: AuthenticatedUser,
  input: unknown,
): Promise<Result<Record<string, never>, IdeaErrorCode>> {
  const parsed = mergeIdeaInputSchema.safeParse(input);
  if (!parsed.success || parsed.data.id === parsed.data.intoId) {
    return fail("INVALID_INPUT", "Escolha duas ideias diferentes.");
  }
  const result = await deps.ideas.merge(parsed.data.id, parsed.data.intoId);
  if (result === "forbidden") {
    return fail("FORBIDDEN", "Você não tem permissão para isto.");
  }
  return result === "ok"
    ? ok({})
    : fail(
        "NOT_FOUND",
        "Ideia não encontrada ou o destino não está publicado.",
      );
}

export async function loadIdeaQueue(
  deps: IdeaDeps,
  _user: AuthenticatedUser,
  input: unknown,
): Promise<
  Result<{ items: QueuedIdea[]; nextOffset: number | null }, IdeaErrorCode>
> {
  const parsed = ideaQueueInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Pedido inválido.");
  const { status, offset } = parsed.data;
  const rows = await deps.ideas.queue({
    status,
    limit: IDEA_QUEUE_PAGE_SIZE + 1,
    offset,
  });
  if (rows === "forbidden") {
    return fail("FORBIDDEN", "Você não tem permissão para isto.");
  }
  return ok({
    items: rows.slice(0, IDEA_QUEUE_PAGE_SIZE),
    nextOffset:
      rows.length > IDEA_QUEUE_PAGE_SIZE ? offset + IDEA_QUEUE_PAGE_SIZE : null,
  });
}

export async function reorderIdeas(
  deps: IdeaDeps,
  _user: AuthenticatedUser,
  input: unknown,
): Promise<Result<Record<string, never>, IdeaErrorCode>> {
  const parsed = reorderIdeasInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Ordem inválida.");
  const result = await deps.ideas.reorder(parsed.data.ids);
  if (result === "forbidden") {
    return fail("FORBIDDEN", "Você não tem permissão para isto.");
  }
  return result === "ok"
    ? ok({})
    : fail(
        "NOT_FOUND",
        "A lista tem uma ideia que saiu do ar. Atualize e tente de novo.",
      );
}
