import { z } from "zod";

// Imagem de compartilhar do Rewatch (#1023). O ano e a pessoa vêm do servidor,
// nunca da entrada.
export const REWATCH_MEDALS = ["original", "uma-cor"] as const;
export type RewatchMedal = (typeof REWATCH_MEDALS)[number];

// Stories que têm imagem própria. A abertura não tem o que compartilhar, e o
// último usa a imagem do perfil (`medal`).
export const REWATCH_SHARE_STORIES = [
  "hours",
  "months",
  "marathon",
  "genres",
  "series",
  "favorites",
  "emotion",
  "character",
  "bookends",
  "era",
  "versus",
] as const;
export type RewatchShareStory = (typeof REWATCH_SHARE_STORIES)[number];

export const rewatchCardInputSchema = z.object({
  // Sem ele, a imagem do perfil.
  story: z.enum(REWATCH_SHARE_STORIES).optional(),
  medal: z.enum(REWATCH_MEDALS),
  showName: z.boolean(),
  showRating: z.boolean(),
});
export type RewatchCardInput = z.infer<typeof rewatchCardInputSchema>;
