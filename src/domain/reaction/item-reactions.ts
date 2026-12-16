import {
  characterVoteInputSchema,
  reactionInputSchema,
  reactionTargetSchema,
} from "@/contracts/reaction";
import { fail, ok, type Result } from "../result";
import type { AuthenticatedUser } from "../user";
import type {
  MyReactions,
  ReactionCounts,
  ReactionDeps,
  ReactionTarget,
} from "./ports";

// Reagir a um episódio ou filme e votar no personagem favorito (#614). Regras
// em docs/regras-de-negocio.md, seção Reações. Cada caso de uso roda numa
// transação só (o `withUser` da borda).

export type ReactionErrorCode =
  | "INVALID_INPUT"
  | "TITLE_NOT_FOUND"
  | "EPISODE_NOT_FOUND"
  | "NOT_REACTABLE"
  | "NOT_WATCHED";

type Resolved = Result<ReactionTarget, ReactionErrorCode>;

// Acha o alvo e confere que existe. Série e temporada não têm reação: só filme
// ou episódio. Com `requireWatched`, exige o item visto.
async function resolveTarget(
  deps: Pick<ReactionDeps, "library">,
  userId: string | null,
  data: { titleId: string } | { episodeId: string },
  requireWatched: boolean,
): Promise<Resolved> {
  if ("episodeId" in data) {
    const episode = await deps.library.findEpisode(data.episodeId);
    if (!episode) return fail("EPISODE_NOT_FOUND", "Episódio não encontrado.");
    if (
      requireWatched &&
      !(await deps.library.hasEpisodeProgress(userId!, data.episodeId))
    ) {
      return fail(
        "NOT_WATCHED",
        "Marque o episódio como assistido para reagir.",
      );
    }
    return ok({ titleId: episode.titleId, episodeId: data.episodeId });
  }
  const mediaType = await deps.library.findTitleMediaType(data.titleId);
  if (!mediaType) return fail("TITLE_NOT_FOUND", "Título não encontrado.");
  if (mediaType !== "movie") {
    return fail(
      "NOT_REACTABLE",
      "Séries e temporadas não têm reação; reaja aos episódios.",
    );
  }
  if (
    requireWatched &&
    !(await deps.library.hasMovieEvent(userId!, data.titleId))
  ) {
    return fail("NOT_WATCHED", "Marque o filme como assistido para reagir.");
  }
  return ok({ titleId: data.titleId, episodeId: null });
}

// Quantas reações quiser por item; exige o item visto.
export async function addReaction(
  deps: Omit<ReactionDeps, "findCast">,
  user: AuthenticatedUser,
  input: unknown,
): Promise<Result<Record<string, never>, ReactionErrorCode>> {
  const parsed = reactionInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Dados inválidos.");
  const target = await resolveTarget(deps, user.id, parsed.data, true);
  if (!target.ok) return target;
  await deps.reactions.addReaction(user.id, target.value, parsed.data.reaction);
  return ok({});
}

// Tirar vale sempre (também com o item desmarcado) e não falha se não existe.
export async function removeReaction(
  deps: Omit<ReactionDeps, "findCast">,
  user: AuthenticatedUser,
  input: unknown,
): Promise<Result<Record<string, never>, ReactionErrorCode>> {
  const parsed = reactionInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Dados inválidos.");
  const target = await resolveTarget(deps, user.id, parsed.data, false);
  if (!target.ok) return target;
  await deps.reactions.removeReaction(
    user.id,
    target.value,
    parsed.data.reaction,
  );
  return ok({});
}

// Um voto por usuário e item; votar de novo troca o anterior.
export async function voteCharacter(
  deps: ReactionDeps,
  user: AuthenticatedUser,
  input: unknown,
): Promise<Result<Record<string, never>, ReactionErrorCode>> {
  const parsed = characterVoteInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Dados inválidos.");
  const target = await resolveTarget(deps, user.id, parsed.data, true);
  if (!target.ok) return target;
  // O voto só vale para quem está no elenco do item, e nome e personagem vêm
  // da cópia do servidor: o cliente não escolhe o texto que os outros veem.
  const episode =
    target.value.episodeId !== null
      ? await deps.library.findEpisode(target.value.episodeId)
      : null;
  const cast = await deps.findCast({
    titleId: target.value.titleId,
    ...(episode
      ? {
          seasonNumber: episode.seasonNumber,
          episodeNumber: episode.episodeNumber,
        }
      : {}),
  });
  if (!cast) {
    return fail(
      "INVALID_INPUT",
      "Não foi possível conferir o elenco agora. Tente de novo.",
    );
  }
  const member = cast.find((m) => m.personId === parsed.data.personId);
  if (!member) {
    return fail("INVALID_INPUT", "Essa pessoa não está no elenco do item.");
  }
  await deps.reactions.upsertVote(user.id, target.value, member);
  return ok({});
}

export async function removeVote(
  deps: Omit<ReactionDeps, "findCast">,
  user: AuthenticatedUser,
  input: unknown,
): Promise<Result<Record<string, never>, ReactionErrorCode>> {
  const parsed = reactionTargetSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Dados inválidos.");
  const target = await resolveTarget(deps, user.id, parsed.data, false);
  if (!target.ok) return target;
  await deps.reactions.removeVote(user.id, target.value);
  return ok({});
}

// O que o usuário marcou no item, para a tela mostrar o estado.
export async function getMyReactions(
  deps: Omit<ReactionDeps, "findCast">,
  user: AuthenticatedUser,
  input: unknown,
): Promise<Result<MyReactions, ReactionErrorCode>> {
  const parsed = reactionTargetSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Dados inválidos.");
  const target = await resolveTarget(deps, user.id, parsed.data, false);
  if (!target.ok) return target;
  return ok(await deps.reactions.getMine(user.id, target.value));
}

// Contagens de todos os usuários no item, para quem entrou. Não identifica
// ninguém. Para não induzir o voto, cada contagem só sai a quem já participou
// do item: as das reações, a quem tem ao menos uma reação, e as dos
// personagens, a quem tem voto. Vale pelo estado atual (tirar a reação ou o
// voto volta a ocultar), e o que fica oculto nunca deixa o servidor.
export async function getReactionCounts(
  deps: Omit<ReactionDeps, "findCast">,
  user: AuthenticatedUser,
  input: unknown,
): Promise<Result<ReactionCounts, ReactionErrorCode>> {
  const parsed = reactionTargetSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Dados inválidos.");
  const target = await resolveTarget(deps, user.id, parsed.data, false);
  if (!target.ok) return target;
  const mine = await deps.reactions.getMine(user.id, target.value);
  const showReactions = mine.reactions.length > 0;
  const showVotes = mine.vote !== null;
  if (!showReactions && !showVotes) return ok({ reactions: [], votes: [] });
  const all = await deps.reactions.countAll(target.value);
  return ok({
    reactions: showReactions ? all.reactions : [],
    votes: showVotes ? all.votes : [],
  });
}
