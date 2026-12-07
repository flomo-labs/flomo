import { episodeViewInputSchema } from "@/contracts/episode";
import { CATALOG_LOCALE } from "../catalog/types";
import { fail, ok, type Result } from "../result";
import type { AuthenticatedUser } from "../user";
import type { RatingAverage } from "../rating/summary";
import type { EpisodeDeps, EpisodeDetail, EpisodeUserState } from "./ports";

export type EpisodeView = EpisodeDetail & {
  // Média e quantidade das notas de todos os usuários; nulo sem nenhuma nota.
  average: RatingAverage | null;
  // Estado do próprio usuário; nulo para visitante.
  user: EpisodeUserState | null;
};

// Leitura de um episódio para a tela (#560): catálogo, vizinhos, média do
// Flomo e, para quem entrou, o que ele viu e a nota dele. Não lê comentários
// (têm paginação própria). A média nunca identifica quem votou; a nota
// individual só vem do próprio usuário (RLS).
export async function getEpisodeView(
  deps: EpisodeDeps,
  user: AuthenticatedUser | null,
  input: unknown,
): Promise<Result<EpisodeView, "INVALID_INPUT" | "EPISODE_NOT_FOUND">> {
  const parsed = episodeViewInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Episódio inválido.");
  const { episodeId } = parsed.data;

  const detail = await deps.episodes.findDetail(episodeId, CATALOG_LOCALE);
  if (!detail) return fail("EPISODE_NOT_FOUND", "Episódio não encontrado.");

  const groups = await deps.ratings.summarizeEpisodes(detail.title.id);
  const group = groups.find((g) => g.episodeId === episodeId);
  const average =
    group && group.count > 0
      ? { average: group.average, count: group.count }
      : null;

  const state = user
    ? await deps.episodes.getUserState(user.id, episodeId)
    : null;

  return ok({ ...detail, average, user: state });
}
