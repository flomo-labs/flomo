import { sql } from "drizzle-orm";
import type {
  FriendShelfItem,
  FriendShelfRepository,
  TitleFriends,
} from "@/domain/activity/friend-shelves-ports";
import type { Tx } from "./client";

type ShelfRow = {
  title_id: string;
  title_name: string;
  poster_path: string | null;
  media_type: "movie" | "tv";
  friend_count: number;
  avg_half_stars: string | null;
  last_at: Date | string;
  friends: Array<{
    id: string;
    handle: string;
    displayName: string | null;
    avatarUrl: string | null;
  }>;
};

type FriendRow = {
  total: number;
  actor_id: string;
  actor_handle: string;
  actor_display_name: string | null;
  actor_avatar_url: string | null;
  watched_at: Date | string;
  half_stars: number | null;
};

// Roda dentro do `withUser`: as funções leem o usuário das claims e decidem
// tudo (quem aparece, interruptores, acesso antecipado).
export function createFriendShelfRepository(tx: Tx): FriendShelfRepository {
  return {
    async shelf({ kind, limit }) {
      const rows = await tx.execute<ShelfRow>(
        sql`select * from app.friend_shelf(${kind}::text, ${limit}::integer)`,
      );
      return [...rows].map(
        (r): FriendShelfItem => ({
          titleId: r.title_id,
          name: r.title_name,
          posterPath: r.poster_path,
          mediaType: r.media_type,
          friendCount: r.friend_count,
          avgHalfStars:
            r.avg_half_stars === null ? null : Number(r.avg_half_stars),
          lastAt: new Date(r.last_at),
          friends: r.friends,
        }),
      );
    },
    async titleFriends({ titleId, limit }) {
      const rows = [
        ...(await tx.execute<FriendRow>(
          sql`select * from app.title_friends(${titleId}::uuid, ${limit}::integer)`,
        )),
      ];
      const result: TitleFriends = {
        total: rows[0]?.total ?? 0,
        friends: rows.map((r) => ({
          id: r.actor_id,
          handle: r.actor_handle,
          displayName: r.actor_display_name,
          avatarUrl: r.actor_avatar_url,
          watchedAt: new Date(r.watched_at),
          halfStars: r.half_stars,
        })),
      };
      return result;
    },
  };
}
