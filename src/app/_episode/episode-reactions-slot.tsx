import { ReactionsSection } from "../_reactions/reactions-section";

// Reações e voto no personagem favorito (#614/#615) da tela de episódio. Só
// aparecem DEPOIS de marcar o episódio como visto (decisão do Renato).
export function EpisodeReactionsSlot({
  episodeId,
  titleId,
  seasonNumber,
  episodeNumber,
  watched,
}: {
  episodeId: string;
  titleId: string;
  seasonNumber: number;
  episodeNumber: number;
  watched: boolean;
}) {
  if (!watched) return null;
  return (
    <ReactionsSection
      target={{ kind: "episode", episodeId }}
      titleId={titleId}
      seasonNumber={seasonNumber}
      episodeNumber={episodeNumber}
    />
  );
}
