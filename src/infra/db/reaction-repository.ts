import { and, eq, isNull, sql } from "drizzle-orm";
import { REACTIONS, type Reaction } from "@/contracts/reaction";
import type {
  ReactionCounts,
  ReactionRepository,
  ReactionTarget,
} from "@/domain/reaction/ports";
import type { Tx } from "./client";
import { characterVotes, itemReactions } from "./schema";

const isReaction = (value: string): value is Reaction =>
  (REACTIONS as readonly string[]).includes(value);

// Filtro do alvo: o episódio, ou o filme (episódio nulo).
function reactionWhere(userId: string, target: ReactionTarget) {
  return and(
    eq(itemReactions.userId, userId),
    target.episodeId
      ? eq(itemReactions.episodeId, target.episodeId)
      : and(
          eq(itemReactions.titleId, target.titleId),
          isNull(itemReactions.episodeId),
        ),
  );
}

function voteWhere(userId: string, target: ReactionTarget) {
  return and(
    eq(characterVotes.userId, userId),
    target.episodeId
      ? eq(characterVotes.episodeId, target.episodeId)
      : and(
          eq(characterVotes.titleId, target.titleId),
          isNull(characterVotes.episodeId),
        ),
  );
}

// Roda dentro do `withUser`; as contagens passam pelas funções do banco
// (security definer), que só devolvem agregados.
export function createReactionRepository(tx: Tx): ReactionRepository {
  return {
    async addReaction(userId, target, reaction) {
      await tx
        .insert(itemReactions)
        .values({
          userId,
          titleId: target.titleId,
          episodeId: target.episodeId,
          reaction,
        })
        .onConflictDoNothing();
    },
    async removeReaction(userId, target, reaction) {
      await tx
        .delete(itemReactions)
        .where(
          and(
            reactionWhere(userId, target),
            eq(itemReactions.reaction, reaction),
          ),
        );
    },
    async upsertVote(userId, target, vote) {
      const values = {
        personId: vote.personId,
        personName: vote.personName,
        character: vote.character,
      };
      await tx
        .insert(characterVotes)
        .values({
          userId,
          titleId: target.titleId,
          episodeId: target.episodeId,
          ...values,
        })
        .onConflictDoUpdate(
          target.episodeId
            ? {
                target: [characterVotes.userId, characterVotes.episodeId],
                targetWhere: sql`${characterVotes.episodeId} is not null`,
                set: values,
              }
            : {
                target: [characterVotes.userId, characterVotes.titleId],
                targetWhere: isNull(characterVotes.episodeId),
                set: values,
              },
        );
    },
    async removeVote(userId, target) {
      await tx.delete(characterVotes).where(voteWhere(userId, target));
    },
    async getMine(userId, target) {
      const [reactions, votes] = await Promise.all([
        tx
          .select({ reaction: itemReactions.reaction })
          .from(itemReactions)
          .where(reactionWhere(userId, target))
          .orderBy(itemReactions.createdAt),
        tx
          .select({
            personId: characterVotes.personId,
            personName: characterVotes.personName,
            character: characterVotes.character,
          })
          .from(characterVotes)
          .where(voteWhere(userId, target)),
      ]);
      return {
        reactions: reactions.map((r) => r.reaction).filter(isReaction),
        vote: votes[0] ?? null,
      };
    },
    async countAll(target): Promise<ReactionCounts> {
      const [reactions, votes] = await Promise.all([
        tx.execute<{ reaction: string; reactions_count: number }>(
          sql`select * from app.item_reaction_counts(${target.titleId}::uuid, ${target.episodeId}::uuid)`,
        ),
        tx.execute<{
          person_id: string;
          person_name: string;
          person_character: string | null;
          votes_count: number;
        }>(
          sql`select * from app.item_character_vote_counts(${target.titleId}::uuid, ${target.episodeId}::uuid)`,
        ),
      ]);
      return {
        reactions: [...reactions]
          .filter((r) => isReaction(r.reaction))
          .map((r) => ({
            reaction: r.reaction as Reaction,
            count: r.reactions_count,
          }))
          // Ordem fixa das 12 reações: a contagem nunca reordena.
          .sort(
            (a, b) =>
              REACTIONS.indexOf(a.reaction) - REACTIONS.indexOf(b.reaction),
          ),
        votes: [...votes].map((v) => ({
          personId: v.person_id,
          personName: v.person_name,
          character: v.person_character,
          count: v.votes_count,
        })),
      };
    },
  };
}
