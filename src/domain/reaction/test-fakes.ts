import { REACTIONS, type Reaction } from "@/contracts/reaction";
import type { MediaType } from "../catalog/types";
import { createFakeLibrary, type FakeEpisode } from "../library/test-fakes";
import type {
  CharacterVote,
  MyReactions,
  ReactionCounts,
  ReactionDeps,
  ReactionRepository,
  ReactionTarget,
} from "./ports";

export const DEFAULT_CAST: CharacterVote[] = [
  { personId: "100", personName: "Ana Lima", character: "Clara" },
  { personId: "200", personName: "Beto Reis", character: null },
];

// Reações em memória para os testes de domínio (sem banco), sobre a biblioteca
// em memória. Imita o que o banco garante: uma linha por reação e um voto por
// usuário e item.
export function createFakeReactions(catalog: {
  titles?: Record<string, MediaType>;
  episodes?: FakeEpisode[];
  // Elenco devolvido para qualquer item (nulo: catálogo fora do ar).
  cast?: CharacterVote[] | null;
}) {
  const library = createFakeLibrary(catalog);
  type Row = { userId: string; key: string; reaction: Reaction };
  type Vote = { userId: string; key: string; vote: CharacterVote };
  const reactions: Row[] = [];
  const votes: Vote[] = [];
  const keyOf = (t: ReactionTarget) => t.episodeId ?? `movie:${t.titleId}`;

  const repo: ReactionRepository = {
    async addReaction(userId, target, reaction) {
      const key = keyOf(target);
      if (
        !reactions.some(
          (r) =>
            r.userId === userId && r.key === key && r.reaction === reaction,
        )
      ) {
        reactions.push({ userId, key, reaction });
      }
    },
    async removeReaction(userId, target, reaction) {
      const key = keyOf(target);
      const i = reactions.findIndex(
        (r) => r.userId === userId && r.key === key && r.reaction === reaction,
      );
      if (i >= 0) reactions.splice(i, 1);
    },
    async upsertVote(userId, target, vote) {
      const key = keyOf(target);
      const i = votes.findIndex((v) => v.userId === userId && v.key === key);
      if (i >= 0) votes[i] = { userId, key, vote };
      else votes.push({ userId, key, vote });
    },
    async removeVote(userId, target) {
      const key = keyOf(target);
      const i = votes.findIndex((v) => v.userId === userId && v.key === key);
      if (i >= 0) votes.splice(i, 1);
    },
    async getMine(userId, target): Promise<MyReactions> {
      const key = keyOf(target);
      return {
        reactions: reactions
          .filter((r) => r.userId === userId && r.key === key)
          .map((r) => r.reaction),
        vote:
          votes.find((v) => v.userId === userId && v.key === key)?.vote ?? null,
      };
    },
    async countAll(target): Promise<ReactionCounts> {
      const key = keyOf(target);
      const counts = REACTIONS.map((reaction) => ({
        reaction,
        count: reactions.filter((r) => r.key === key && r.reaction === reaction)
          .length,
      })).filter((c) => c.count > 0);
      const byPerson = new Map<
        string,
        { vote: CharacterVote; count: number }
      >();
      for (const v of votes.filter((x) => x.key === key)) {
        const entry = byPerson.get(v.vote.personId);
        byPerson.set(v.vote.personId, {
          vote: v.vote,
          count: (entry?.count ?? 0) + 1,
        });
      }
      return {
        reactions: counts,
        votes: [...byPerson.values()]
          .map(({ vote, count }) => ({ ...vote, count }))
          .sort((a, b) => b.count - a.count),
      };
    },
  };

  const cast = catalog.cast === undefined ? DEFAULT_CAST : catalog.cast;
  const deps: ReactionDeps = {
    reactions: repo,
    library: library.deps.library,
    findCast: async () => cast,
  };
  return { deps, library, reactions, votes };
}
