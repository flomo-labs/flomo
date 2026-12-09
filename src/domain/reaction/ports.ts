import type { Reaction } from "@/contracts/reaction";
import type { LibraryRepository } from "../library/ports";

// Porta das reações e do voto no personagem favorito (#614), implementada em
// infra/ (ADR-001). Dentro do `withUser`, o RLS limita as linhas lidas e
// gravadas às do próprio usuário. `episodeId` nulo = filme.

export type ReactionTarget = { titleId: string; episodeId: string | null };

export type CharacterVote = {
  personId: string;
  personName: string;
  character: string | null;
};

// O que o usuário marcou num item.
export type MyReactions = {
  reactions: Reaction[];
  vote: CharacterVote | null;
};

// Contagens de todos os usuários, só agregados: nunca quem reagiu ou votou.
export type VoteCount = CharacterVote & { count: number };
export type ReactionCounts = {
  reactions: { reaction: Reaction; count: number }[];
  votes: VoteCount[];
};

export interface ReactionRepository {
  // Idempotente: reagir de novo com a mesma reação não duplica.
  addReaction(
    userId: string,
    target: ReactionTarget,
    reaction: Reaction,
  ): Promise<void>;
  removeReaction(
    userId: string,
    target: ReactionTarget,
    reaction: Reaction,
  ): Promise<void>;
  // Grava o voto, trocando o anterior.
  upsertVote(
    userId: string,
    target: ReactionTarget,
    vote: CharacterVote,
  ): Promise<void>;
  removeVote(userId: string, target: ReactionTarget): Promise<void>;
  getMine(userId: string, target: ReactionTarget): Promise<MyReactions>;
  // Funções app.item_reaction_counts e app.item_character_vote_counts.
  countAll(target: ReactionTarget): Promise<ReactionCounts>;
}

// "Só reage quem marcou como visto" usa o estado da biblioteca, como a nota.
export type ReactionDeps = {
  reactions: ReactionRepository;
  // Elenco do item (elenco fixo da série e convidados do episódio, #105), para
  // o voto só aceitar quem está nele. Nulo se o catálogo não responder.
  findCast(scope: {
    titleId: string;
    seasonNumber?: number;
    episodeNumber?: number;
  }): Promise<CharacterVote[] | null>;
  library: Pick<
    LibraryRepository,
    | "findEpisode"
    | "findTitleMediaType"
    | "hasMovieEvent"
    | "hasEpisodeProgress"
  >;
};
