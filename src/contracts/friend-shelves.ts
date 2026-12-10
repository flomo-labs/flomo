import { z } from "zod";

// Prateleiras de amigos no Descobrir e "amigos que assistiram" na tela do
// título (#729, ADR-005).
export const FRIEND_SHELF_KINDS = ["watched", "trending", "rated"] as const;
export type FriendShelfKind = (typeof FRIEND_SHELF_KINDS)[number];

export const friendShelfInputSchema = z.object({
  kind: z.enum(FRIEND_SHELF_KINDS),
  limit: z.number().int().min(1).max(30).default(20),
});
export type FriendShelfInput = z.input<typeof friendShelfInputSchema>;

export const titleFriendsInputSchema = z.object({
  titleId: z.string().uuid(),
  limit: z.number().int().min(1).max(50).default(20),
});
export type TitleFriendsInput = z.input<typeof titleFriendsInputSchema>;
