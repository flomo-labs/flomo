import type { Answered, ComparisonItem, RatedItem } from "./comparison-search";
import type { RatingDeps } from "./ports";

// O que a tela mostra do item oferecido. A nota dele fica de fora, para não
// influenciar a resposta.
export type ComparisonTitle = {
  name: string;
  posterPath: string | null;
  seasonNumber: number | null;
  episodeNumber: number | null;
};

// Porta da nota por comparação. Dentro do `withUser`, o RLS limita tudo ao
// próprio usuário.
export interface ComparisonRepository {
  // Itens avaliados do tipo, da nota mexida mais recentemente para a mais
  // antiga.
  listRated(userId: string, kind: "movie" | "episode"): Promise<RatedItem[]>;
  // Respostas da sessão sobre o item avaliado, na ordem em que foram dadas.
  // `titleId` e `episodeId` de cada uma são os do item oferecido.
  listSession(
    userId: string,
    sessionId: string,
    subject: ComparisonItem,
  ): Promise<Answered[]>;
  // Falso se o item já tinha resposta na sessão e nada foi gravado.
  record(
    userId: string,
    sessionId: string,
    subject: ComparisonItem,
    answer: Answered,
  ): Promise<boolean>;
  describe(item: ComparisonItem): Promise<ComparisonTitle>;
}

export type ComparisonDeps = {
  comparisons: ComparisonRepository;
  library: RatingDeps["library"];
};
