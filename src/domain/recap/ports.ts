import type { Reaction } from "@/contracts/reaction";

// Um registro assistido do ano. `day` é o dia em America/Sao_Paulo.
export type RecapEvent = {
  titleId: string;
  episodeId: string | null;
  day: string;
  watchedAt: string;
  precision: "exact" | "day" | "month";
  // Marcado na hora no app (nem retroativo nem importado).
  live: boolean;
  minutes: number;
  // Nota atual do item (meias estrelas, 1 a 10).
  rating: number | null;
};

export type RecapTitle = {
  titleId: string;
  isMovie: boolean;
  name: string;
  posterPath: string | null;
  releaseDate: string | null;
  originalLanguage: string | null;
  // Nota do público no TMDB (0 a 10) e número de votos.
  publicScore: number | null;
  publicVotes: number;
  // Situação "Assistido" na biblioteca (série terminada).
  finished: boolean;
  genres: { id: string; name: string }[];
};

export type RecapReaction = { titleId: string; reaction: Reaction };

export type RecapVote = {
  titleId: string;
  personId: string;
  personName: string;
  character: string | null;
};

export type RecapSocial = { comments: number; likesReceived: number };

export type RecapData = {
  events: RecapEvent[];
  titles: RecapTitle[];
  reactions: RecapReaction[];
  votes: RecapVote[];
  social: RecapSocial;
};

// Porta do Resumo do ano (#459): tudo o que os blocos precisam, lido uma vez,
// só do próprio usuário.
export interface YearRecapRepository {
  load(year: number): Promise<RecapData>;
}
