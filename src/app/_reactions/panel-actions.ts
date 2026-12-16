"use server";

import { z } from "zod";
import { getCurrentUser } from "../_auth/session";
import { loadEpisode } from "../_episode/queries";
import { loadReactionPanelData, type ReactionPanelData } from "./panel-data";
import { getReactionState } from "./queries";

const inputSchema = z.union([
  z.object({ episodeId: z.uuid() }),
  z.object({ titleId: z.uuid() }),
]);

// Dados do painel de reações para a folha dos Seguintes (#653), pedidos depois
// de marcar o item como assistido. Lê só o que é da própria pessoa e as
// contagens públicas; `null` sem login, com entrada inválida ou se não der para
// ler (a folha só omite as reações).
export async function loadReactionPanel(
  input: unknown,
): Promise<ReactionPanelData | null> {
  const parsed = inputSchema.safeParse(input);
  const user = await getCurrentUser();
  if (!parsed.success || !user) return null;
  if ("titleId" in parsed.data) {
    return loadReactionPanelData(
      { kind: "movie", titleId: parsed.data.titleId },
      { titleId: parsed.data.titleId },
    );
  }
  const episode = await loadEpisode(user, parsed.data.episodeId);
  if (episode.status !== "ok") return null;
  const { view } = episode;
  return loadReactionPanelData(
    { kind: "episode", episodeId: view.id },
    {
      titleId: view.title.id,
      seasonNumber: view.seasonNumber,
      episodeNumber: view.episodeNumber,
    },
  );
}

// Só as contagens, para o painel se atualizar depois de reagir ou votar (o
// servidor só as envia a quem já reagiu ou votou no item). `null` sem login,
// com entrada inválida ou se não der para ler.
export async function loadReactionCounts(input: unknown): Promise<{
  reactionCounts: ReactionPanelData["reactionCounts"];
  voteCounts: ReactionPanelData["voteCounts"];
} | null> {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return null;
  const key =
    "titleId" in parsed.data
      ? `filme:${parsed.data.titleId}`
      : `episodio:${parsed.data.episodeId}`;
  const state = await getReactionState(key);
  if (!state) return null;
  return {
    reactionCounts: Object.fromEntries(
      state.counts.reactions.map((r) => [r.reaction, r.count]),
    ),
    voteCounts: Object.fromEntries(
      state.counts.votes.map((v) => [v.personId, v.count]),
    ),
  };
}
