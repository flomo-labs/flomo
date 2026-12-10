import type { FriendShelfKind } from "@/contracts/friend-shelves";

export type FriendShelfFriend = {
  id: string;
  handle: string;
  displayName: string | null;
  avatarUrl: string | null;
};

export type FriendShelfItem = {
  titleId: string;
  name: string;
  posterPath: string | null;
  mediaType: "movie" | "tv";
  friendCount: number;
  // Média das notas dos amigos em meias estrelas; só na prateleira "rated".
  avgHalfStars: number | null;
  lastAt: Date;
  // Até 3 amigos, os que assistiram mais recentemente (fotos sobre o pôster).
  friends: FriendShelfFriend[];
};

export type TitleFriend = {
  id: string;
  handle: string;
  displayName: string | null;
  avatarUrl: string | null;
  watchedAt: Date;
  halfStars: number | null;
};

export type TitleFriends = {
  // Quantos amigos assistiram, mesmo que `friends` traga só os mais recentes.
  total: number;
  friends: TitleFriend[];
};

export interface FriendShelfRepository {
  // Visibilidade, bloqueio, interruptores e acesso antecipado são do banco;
  // sem nada, volta vazio.
  shelf(input: {
    kind: FriendShelfKind;
    limit: number;
  }): Promise<FriendShelfItem[]>;
  titleFriends(input: {
    titleId: string;
    limit: number;
  }): Promise<TitleFriends>;
}

export type FriendShelfDeps = { shelves: FriendShelfRepository };
