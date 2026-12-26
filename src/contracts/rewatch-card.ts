import { z } from "zod";

// Imagem de compartilhar do Rewatch (#1023). O ano e a pessoa vêm do servidor,
// nunca da entrada.
export const REWATCH_MEDALS = ["original", "uma-cor"] as const;
export type RewatchMedal = (typeof REWATCH_MEDALS)[number];

export const rewatchCardInputSchema = z.object({
  medal: z.enum(REWATCH_MEDALS),
  showName: z.boolean(),
});
export type RewatchCardInput = z.infer<typeof rewatchCardInputSchema>;
