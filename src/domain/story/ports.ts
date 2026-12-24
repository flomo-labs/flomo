import type { WatchedAtPrecision } from "../library/values";

// Porta da imagem do story (#956), implementada em infra/ (ADR-001). Roda no
// `withUser`: todo dado é da própria pessoa.

// Registro mais recente do histórico e a nota atual do item.
export type StoryWatch = {
  watchedAt: Date | null;
  precision: WatchedAtPrecision;
  // Meias estrelas (1 a 10), ou nulo sem nota.
  halfStars: number | null;
};

export type StoryMovie = {
  title: string;
  posterPath: string | null;
  // AAAA-MM-DD.
  releaseDate: string | null;
};

export type StoryEpisode = {
  title: string;
  posterPath: string | null;
  seasonNumber: number;
  episodeNumber: number;
  name: string | null;
};

export type StoryProfile = {
  handle: string;
  displayName: string | null;
  avatarUrl: string | null;
};

export interface StoryRepository {
  findProfile(userId: string): Promise<StoryProfile | null>;
  // Nulo quando o título não existe ou não é filme.
  findMovie(titleId: string, locale: string): Promise<StoryMovie | null>;
  findEpisode(episodeId: string, locale: string): Promise<StoryEpisode | null>;
  // Nulo quando a pessoa não tem registro do item no histórico.
  findWatch(
    userId: string,
    target: { titleId: string } | { episodeId: string },
  ): Promise<StoryWatch | null>;
}

export type StoryDeps = { story: StoryRepository; now: () => Date };
