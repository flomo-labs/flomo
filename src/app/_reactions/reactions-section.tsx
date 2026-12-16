import { getTranslations } from "next-intl/server";
import { Card } from "@/components/ui/card";
import { REACTIONS, type Reaction } from "@/contracts/reaction";
import { loadReactionPanelData, type ReactionPanelSource } from "./panel-data";
import { ReactionsPanel, type ReactionsPanelLabels } from "./reactions-panel";

// Rótulos do painel, traduzidos no servidor (também usados pela folha dos
// Seguintes).
export async function getReactionsPanelLabels(): Promise<ReactionsPanelLabels> {
  const t = await getTranslations("Reactions");
  return {
    reactionsTitle: t("title"),
    reactions: Object.fromEntries(
      REACTIONS.map((r) => [r, t(`reaction.${r}`)]),
    ) as Record<Reaction, string>,
    characterTitle: t("favoriteCharacter"),
    characterOrderChanged: t("characterOrderChanged"),
    failed: t("failed"),
  };
}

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
  target: ReactionPanelSource;
  titleId: string;
  // Só do episódio, para achar os convidados dele.
  seasonNumber?: number;
  episodeNumber?: number;
}) {
  const [data, labels] = await Promise.all([
    loadReactionPanelData(target, { titleId, seasonNumber, episodeNumber }),
    getReactionsPanelLabels(),
  ]);
  if (!data) return null;

  return (
    <Card padding="md" className="flex flex-col gap-4">
      <ReactionsPanel
        target={
          target.kind === "episode"
            ? { episodeId: target.episodeId }
            : { titleId: target.titleId }
        }
        candidates={data.candidates}
        initialReactions={data.reactions}
        initialVoteId={data.voteId}
        initialReactionCounts={data.reactionCounts}
        initialVoteCounts={data.voteCounts}
        labels={labels}
      />
    </Card>
  );
}
