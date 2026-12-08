import { getTranslations } from "next-intl/server";
import { getCast } from "@/app/_catalog/gateway";
import type { VoteCandidate } from "@/components/reactions/character-vote-list";
import { Card } from "@/components/ui/card";
import { REACTIONS, type Reaction } from "@/contracts/reaction";
import { ReactionsPanel } from "./reactions-panel";
import { getReactionState } from "./queries";

type ReactionTarget =
  | { kind: "episode"; episodeId: string }
  | { kind: "movie"; titleId: string };

// Reações e voto no personagem favorito, para quem entrou e já viu o item
// (a regra também é conferida no servidor). Os personagens são o elenco fixo
// e os convidados do episódio (#105); se o catálogo não responder, as reações
// aparecem sem o voto.
export async function ReactionsSection({
  target,
  titleId,
  seasonNumber,
  episodeNumber,
}: {
  target: ReactionTarget;
  titleId: string;
  // Só do episódio, para achar os convidados dele.
  seasonNumber?: number;
  episodeNumber?: number;
}) {
  const key =
    target.kind === "episode"
      ? `episodio:${target.episodeId}`
      : `filme:${target.titleId}`;
  const [state, castResult, t] = await Promise.all([
    getReactionState(key),
    getCast({ titleId, seasonNumber, episodeNumber }).catch(() => null),
    getTranslations("Reactions"),
  ]);
  if (!state) return null;

  const candidates: VoteCandidate[] = castResult?.ok
    ? castResult.value.map((m) => ({
        personId: m.personId,
        name: m.name,
        character: m.character,
        profilePath: m.profilePath,
      }))
    : [];

  const labels = Object.fromEntries(
    REACTIONS.map((r) => [r, t(`reaction.${r}`)]),
  ) as Record<Reaction, string>;

  return (
    <Card padding="md" className="flex flex-col gap-4">
      <ReactionsPanel
        target={
          target.kind === "episode"
            ? { episodeId: target.episodeId }
            : { titleId: target.titleId }
        }
        candidates={candidates}
        initialReactions={state.mine.reactions}
        initialVoteId={state.mine.vote?.personId ?? null}
        initialReactionCounts={Object.fromEntries(
          state.counts.reactions.map((r) => [r.reaction, r.count]),
        )}
        initialVoteCounts={Object.fromEntries(
          state.counts.votes.map((v) => [v.personId, v.count]),
        )}
        labels={{
          reactionsTitle: t("title"),
          reactions: labels,
          characterTitle: t("favoriteCharacter"),
          failed: t("failed"),
        }}
      />
    </Card>
  );
}
