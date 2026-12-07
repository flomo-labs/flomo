import type { CurrentUser } from "@/app/_auth/session";
import { getEpisodeView, type EpisodeView } from "@/domain/episode/get-episode";
import { getDb, withUser } from "@/infra/db/client";
import { createEpisodeRepository } from "@/infra/db/episode-repository";
import { createRatingRepository } from "@/infra/db/rating-repository";

export type EpisodeLoad =
  | { status: "ok"; view: EpisodeView }
  | { status: "not-found" }
  | { status: "error" };

// Leitura da tela de episódio (#560). Visitante lê só o catálogo e a média
// (o que a página pública do título já mostra); logado também o próprio estado.
export async function loadEpisode(
  user: CurrentUser | null,
  episodeId: string,
): Promise<EpisodeLoad> {
  try {
    const result = user
      ? await withUser(user.claims, (tx) =>
          getEpisodeView(
            {
              episodes: createEpisodeRepository(tx),
              ratings: createRatingRepository(tx),
            },
            { id: user.id },
            { episodeId },
          ),
        )
      : await getEpisodeView(
          {
            episodes: createEpisodeRepository(getDb()),
            ratings: createRatingRepository(getDb()),
          },
          null,
          { episodeId },
        );
    if (result.ok) return { status: "ok", view: result.value };
    return result.error.code === "EPISODE_NOT_FOUND"
      ? { status: "not-found" }
      : { status: "error" };
  } catch (error) {
    console.error("Falha ao ler o episódio:", error);
    return { status: "error" };
  }
}
