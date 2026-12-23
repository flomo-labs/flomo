import type { StoryCard } from "@/domain/story/get-story-card";

// O que os dois modelos recebem: o cartão e as imagens já carregadas.
export type StoryLayoutProps = {
  card: StoryCard;
  name: string | null;
  initials: string;
  // Data URLs; nulo sem pôster ou sem foto.
  poster: string | null;
  avatar: string | null;
};
