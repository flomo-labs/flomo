import "server-only";
import { getCast } from "@/app/_catalog/gateway";
import type { VoteCandidate } from "@/components/reactions/character-vote-list";
import type { Reaction } from "@/contracts/reaction";
import { getReactionState } from "./queries";

// O que o `ReactionsPanel` precisa para abrir: serializável, para sair tanto
// da página (servidor) quanto de uma Server Action (folha dos Seguintes).
export type ReactionPanelData = {
  candidates: VoteCandidate[];
  reactions: Reaction[];
  voteId: string | null;
  reactionCounts: Partial<Record<Reaction, number>>;
  voteCounts: Record<string, number>;
};

export type ReactionPanelSource =
  | { kind: "episode"; episodeId: string }
  | { kind: "movie"; titleId: string };

// Lê o estado (o que a pessoa marcou e as contagens de todos) e o elenco
// (#105). Se o catálogo não responder, as reações vêm sem o voto. `null` sem
// login ou se não der para ler.
export async function loadReactionPanelData(
  source: ReactionPanelSource,
  scope: { titleId: string; seasonNumber?: number; episodeNumber?: number },
): Promise<ReactionPanelData | null> {
  const key =
    source.kind === "episode"
      ? `episodio:${source.episodeId}`
      : `filme:${source.titleId}`;
  const [state, cast] = await Promise.all([
    getReactionState(key),
    getCast(scope).catch(() => null),
  ]);
  if (!state) return null;
  return {
    candidates: cast?.ok
      ? cast.value.map((m) => ({
          personId: m.personId,
          name: m.name,
          character: m.character,
          profilePath: m.profilePath,
        }))
      : [],
    reactions: state.mine.reactions,
    voteId: state.mine.vote?.personId ?? null,
    reactionCounts: Object.fromEntries(
      state.counts.reactions.map((r) => [r.reaction, r.count]),
    ),
    voteCounts: Object.fromEntries(
      state.counts.votes.map((v) => [v.personId, v.count]),
    ),
  };
}
