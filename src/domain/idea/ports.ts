import type {
  IdeaFilter,
  IdeaOrigin,
  IdeaQueueStatus,
  IdeaSort,
  IdeaStatus,
  ReviewIdeaInput,
} from "@/contracts/idea";

// Linha da lista e do detalhe públicos. Nunca traz e-mail nem quem votou.
export type Idea = {
  id: string;
  title: string;
  description: string | null;
  status: IdeaStatus;
  origin: IdeaOrigin;
  progress: number | null;
  voteCount: number;
  // Nome de usuário de quem sugeriu; nulo nas ideias da equipe e quando a
  // conta foi excluída (a tela mostra "ex-usuário" só no segundo caso).
  authorHandle: string | null;
  createdAt: Date;
  statusChangedAt: Date;
  shippedAt: Date | null;
  // Se quem pergunta votou (sempre falso para visitante).
  voted: boolean;
};

export type IdeaDetail = Idea & {
  isMine: boolean;
  // Só para quem sugeriu.
  declineReason: string | null;
  mergedIntoId: string | null;
};

// Linha da fila da moderação (#933).
export type QueuedIdea = Omit<Idea, "voted"> & {
  declineReason: string | null;
  mergedInto: { id: string; title: string } | null;
  // Posição na ordem manual; nula fora dela.
  manualPosition: number | null;
};

export type MyIdea = {
  id: string;
  title: string;
  description: string | null;
  status: IdeaStatus;
  voteCount: number;
  declineReason: string | null;
  mergedInto: { id: string; title: string } | null;
  createdAt: Date;
};

export type SimilarIdea = {
  id: string;
  title: string;
  status: IdeaStatus;
  voteCount: number;
  voted: boolean;
};

export type VoteState = { voted: boolean; voteCount: number };

export type RepositoryLimitError = "rate_limited" | "limit_not_configured";

// Porta das ideias, implementada em infra/ (ADR-001). A decisão final é do
// banco (funções `app.idea_*`, migration 0082): visibilidade, voto único,
// limites e quem pode revisar.
export interface IdeaRepository {
  // Pede-se uma a mais que a página para saber se há próxima (`offset`).
  list(input: {
    sort: IdeaSort;
    filter: IdeaFilter;
    query?: string;
    limit: number;
    offset: number;
  }): Promise<Idea[]>;
  get(id: string): Promise<IdeaDetail | null>;
  mine(): Promise<MyIdea[]>;
  similar(title: string): Promise<SimilarIdea[]>;
  suggest(input: {
    title: string;
    description?: string;
  }): Promise<
    | { outcome: "created" | "duplicate"; id: string }
    | RepositoryLimitError
    | "too_many_pending"
  >;
  // `closed`: lançada, recusada ou duplicada não aceita voto novo.
  vote(
    id: string,
  ): Promise<
    | ({ outcome: "ok" | "closed" } & VoteState)
    | "not_found"
    | RepositoryLimitError
  >;
  unvote(
    id: string,
  ): Promise<
    ({ outcome: "ok" } & VoteState) | "not_found" | RepositoryLimitError
  >;
  // Falso se não existe, não é da pessoa ou já saiu de `pending_review`.
  deleteOwn(id: string): Promise<boolean>;
  // Só quem tem a permissão `ideas`; sem ela, "forbidden".
  review(input: ReviewIdeaInput): Promise<"ok" | "not_found" | "forbidden">;
  merge(id: string, intoId: string): Promise<"ok" | "not_found" | "forbidden">;
  queue(input: {
    status: IdeaQueueStatus;
    limit: number;
    offset: number;
  }): Promise<QueuedIdea[] | "forbidden">;
  // "not_found": alguma não existe, não está publicada ou já foi lançada.
  reorder(ids: string[]): Promise<"ok" | "not_found" | "forbidden">;
}

export type IdeaDeps = { ideas: IdeaRepository };
