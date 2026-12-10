import { z } from "zod";

// Atividade dos amigos (#720, ADR-005): pedido de uma página e forma dos
// eventos. O cursor é o do último evento recebido (`cursorAt` é o texto da
// data, com microssegundos, para a página seguinte não pular nem repetir).
export const FRIEND_ACTIVITY_DEFAULT_PAGE_SIZE = 30;
export const FRIEND_ACTIVITY_MAX_PAGE_SIZE = 50;

export const friendActivityCursorSchema = z.object({
  cursorAt: z.string().min(1).max(64),
  eventKey: z.string().min(1).max(200),
});
export type FriendActivityCursor = z.infer<typeof friendActivityCursorSchema>;

export const friendActivityInputSchema = z.object({
  limit: z
    .number()
    .int()
    .min(1)
    .max(FRIEND_ACTIVITY_MAX_PAGE_SIZE)
    .default(FRIEND_ACTIVITY_DEFAULT_PAGE_SIZE),
  // `null` é a primeira página.
  after: friendActivityCursorSchema.nullable().default(null),
});
export type FriendActivityInput = z.input<typeof friendActivityInputSchema>;

export const FRIEND_ACTIVITY_KINDS = [
  "watched",
  "comment",
  "like",
  "vote",
] as const;
export type FriendActivityKind = (typeof FRIEND_ACTIVITY_KINDS)[number];
