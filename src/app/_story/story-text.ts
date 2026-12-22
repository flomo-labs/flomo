import type { StoryCard } from "@/domain/story/get-story-card";

// Emoji no nome pediria a imagem dele a um CDN de terceiros na hora de gerar;
// some do nome. Se não sobrar nada, vale o nome de usuário.
export function storyName(displayName: string | null): string | null {
  const clean = (displayName ?? "")
    .replace(
      /[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u200d\ufe0f\u20e3]/gu,
      "",
    )
    .replace(/\s+/g, " ")
    .trim();
  return clean || null;
}

export function episodeCode(season: number, episode: number): string {
  return `T${season}:E${episode}`;
}

export function movieLine(card: Extract<StoryCard, { kind: "movie" }>): string {
  return card.year ? `Filme · ${card.year}` : "Filme";
}

export function watchedLine(label: string): string {
  return `Assistido ${label}`;
}

// Título longo sai menor, para caber na área segura do story.
export function titleSize(
  title: string,
  { base, small, limit }: { base: number; small: number; limit: number },
): number {
  return title.length > limit ? small : base;
}
