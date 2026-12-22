import { getLibraryState } from "../_library/state";
import { ReactionsSection } from "../_reactions/reactions-section";

// Reações e voto no personagem favorito (#614/#615) na tela do filme. Como no
// episódio, só aparecem DEPOIS de marcar o filme como visto (#559). Visitante
// não vê o painel.
export async function MovieReactionsSlot({ titleId }: { titleId: string }) {
  const view = await getLibraryState(titleId);
  if (view.kind !== "ok") return null;
  const watched = view.state.watched.some((w) => w.episodeId === null);
  if (!watched) return null;
  return (
    <ReactionsSection target={{ kind: "movie", titleId }} titleId={titleId} />
  );
}
