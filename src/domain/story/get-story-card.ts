import { storyInputSchema, type StoryModel } from "@/contracts/story";
import { CATALOG_LOCALE } from "../catalog/types";
import { fail, ok, type Result } from "../result";
import type { AuthenticatedUser } from "../user";
import { storyDateLabel } from "./date-label";
import type { StoryDeps, StoryProfile } from "./ports";

// O que a imagem do story mostra, já com o que a pessoa escondeu fora.
export type StoryCard = {
  model: StoryModel;
  title: string;
  posterPath: string | null;
  profile: StoryProfile;
  // Meias estrelas; nulo sem nota ou com a nota escondida.
  halfStars: number | null;
  // "10 dez.", "em 2024"; nulo sem data ou com a data escondida.
  watchedLabel: string | null;
} & (
  | { kind: "movie"; year: string | null }
  | {
      kind: "episode";
      seasonNumber: number;
      episodeNumber: number;
      episodeName: string | null;
    }
);

export async function getStoryCard(
  deps: StoryDeps,
  user: AuthenticatedUser,
  input: unknown,
): Promise<
  Result<StoryCard, "INVALID_INPUT" | "NOT_FOUND" | "NOT_WATCHED">
> {
  const parsed = storyInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Pedido inválido.");
  const { model, showRating, showDate, titleId, episodeId } = parsed.data;

  const profile = await deps.story.findProfile(user.id);
  if (!profile) return fail("NOT_FOUND", "Perfil não encontrado.");

  let item;
  if (episodeId) {
    const episode = await deps.story.findEpisode(episodeId, CATALOG_LOCALE);
    if (!episode) return fail("NOT_FOUND", "Episódio não encontrado.");
    item = {
      kind: "episode" as const,
      title: episode.title,
      posterPath: episode.posterPath,
      seasonNumber: episode.seasonNumber,
      episodeNumber: episode.episodeNumber,
      episodeName: episode.name,
    };
  } else {
    const movie = await deps.story.findMovie(titleId!, CATALOG_LOCALE);
    if (!movie) return fail("NOT_FOUND", "Filme não encontrado.");
    item = {
      kind: "movie" as const,
      title: movie.title,
      posterPath: movie.posterPath,
      year: movie.releaseDate?.slice(0, 4) ?? null,
    };
  }

  const watch = await deps.story.findWatch(
    user.id,
    episodeId ? { episodeId } : { titleId: titleId! },
  );
  if (!watch) {
    return fail("NOT_WATCHED", "Marque como assistido para compartilhar.");
  }

  return ok({
    ...item,
    model,
    profile,
    halfStars: showRating ? watch.halfStars : null,
    watchedLabel: showDate
      ? storyDateLabel(watch.watchedAt, watch.precision, deps.now())
      : null,
  });
}
