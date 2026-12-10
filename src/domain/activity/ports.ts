import type {
  FriendActivityCursor,
  FriendActivityKind,
} from "@/contracts/friend-activity";

export type FriendActivityPerson = {
  id: string;
  handle: string;
  displayName: string | null;
  avatarUrl: string | null;
};

// Um evento da atividade de quem a pessoa segue (migration 0055).
// - watched: `itemCount` itens da mesma série (ou um filme) na mesma janela de
//   6 h; de `from` a `to` (temporada e episódio); `halfStars` só com um item.
// - comment: o comentário (`commentBody`, com `containsSpoilers`).
// - like: `itemCount` curtidas na janela; mostra o comentário da mais recente
//   e o autor dele.
export type FriendActivityEvent = {
  kind: FriendActivityKind;
  eventKey: string;
  occurredAt: Date;
  cursorAt: string;
  actor: FriendActivityPerson;
  title: {
    id: string;
    name: string;
    posterPath: string | null;
    mediaType: "movie" | "tv";
  };
  from: { season: number; episode: number } | null;
  to: { season: number; episode: number } | null;
  itemCount: number;
  halfStars: number | null;
  // Personagem votado ("Ted Lasso"): no `vote` ou, se há os dois na mesma
  // janela, no `watched`.
  characterName: string | null;
  comment: {
    id: string;
    body: string;
    containsSpoilers: boolean;
    author: Omit<FriendActivityPerson, "avatarUrl">;
  } | null;
};

export interface FriendActivityRepository {
  // Do mais recente para o mais antigo. Visibilidade, bloqueio, interruptores
  // de privacidade e acesso antecipado são do banco; sem nada, volta vazio.
  list(page: {
    limit: number;
    after: FriendActivityCursor | null;
  }): Promise<FriendActivityEvent[]>;
}

export type FriendActivityDeps = { activity: FriendActivityRepository };
