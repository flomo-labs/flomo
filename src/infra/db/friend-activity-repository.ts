import { sql } from "drizzle-orm";
import type { FriendActivityKind } from "@/contracts/friend-activity";
import type {
  FriendActivityEvent,
  FriendActivityRepository,
} from "@/domain/activity/ports";
import type { Tx } from "./client";

type Row = {
  kind: FriendActivityKind;
  event_key: string;
  occurred_at: Date | string;
  cursor_at: string;
  actor_id: string;
  actor_handle: string;
  actor_display_name: string | null;
  actor_avatar_url: string | null;
  title_id: string;
  title_name: string;
  poster_path: string | null;
  media_type: "movie" | "tv";
  season_from: number | null;
  episode_from: number | null;
  season_to: number | null;
  episode_to: number | null;
  item_count: number;
  half_stars: number | null;
  comment_id: string | null;
  comment_body: string | null;
  contains_spoilers: boolean | null;
  comment_author_id: string | null;
  comment_author_handle: string | null;
  comment_author_display_name: string | null;
  character_name: string | null;
  // Ausentes enquanto a 0114 não roda (o deploy não espera a migration).
  comment_season?: number | null;
  comment_episode?: number | null;
};

function position(season: number | null, episode: number | null) {
  return season !== null && episode !== null ? { season, episode } : null;
}

function toEvent(r: Row): FriendActivityEvent {
  return {
    kind: r.kind,
    eventKey: r.event_key,
    occurredAt: new Date(r.occurred_at),
    cursorAt: r.cursor_at,
    actor: {
      id: r.actor_id,
      handle: r.actor_handle,
      displayName: r.actor_display_name,
      avatarUrl: r.actor_avatar_url,
    },
    title: {
      id: r.title_id,
      name: r.title_name,
      posterPath: r.poster_path,
      mediaType: r.media_type,
    },
    from: position(r.season_from, r.episode_from),
    to: position(r.season_to, r.episode_to),
    itemCount: r.item_count,
    halfStars: r.half_stars,
    characterName: r.character_name,
    comment:
      r.comment_id !== null &&
      r.comment_body !== null &&
      r.comment_author_id !== null &&
      r.comment_author_handle !== null
        ? {
            id: r.comment_id,
            body: r.comment_body,
            containsSpoilers: r.contains_spoilers ?? false,
            seasonNumber: r.comment_season ?? null,
            episodeNumber: r.comment_episode ?? null,
            author: {
              id: r.comment_author_id,
              handle: r.comment_author_handle,
              displayName: r.comment_author_display_name,
            },
          }
        : null,
  };
}

// Roda dentro do `withUser`: a função `app.friend_activity` lê o usuário das
// claims e decide tudo (quem aparece, interruptores, acesso antecipado).
export function createFriendActivityRepository(
  tx: Tx,
): FriendActivityRepository {
  return {
    async list({ limit, after }) {
      const rows = await tx.execute<Row>(
        sql`select * from app.friend_activity(${limit}::integer, ${after?.cursorAt ?? null}::timestamptz, ${after?.eventKey ?? null}::text)`,
      );
      return [...rows].map(toEvent);
    },
  };
}
