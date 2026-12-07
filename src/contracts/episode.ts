import { z } from "zod";

// Entrada da leitura de um episódio (tela de episódio, #560).
export const episodeViewInputSchema = z.object({
  episodeId: z.uuid(),
});

export type EpisodeViewInput = z.infer<typeof episodeViewInputSchema>;
