import { z } from "zod";

// Imagem do story (#956): um filme ou um episódio, num dos dois modelos. A
// pessoa vem da sessão, nunca da entrada.
export const STORY_MODELS = ["holofote", "tela-cheia"] as const;
export const storyModelSchema = z.enum(STORY_MODELS);
export type StoryModel = z.infer<typeof storyModelSchema>;

const target = z.union([
  z.object({ titleId: z.uuid(), episodeId: z.undefined().optional() }),
  z.object({ episodeId: z.uuid(), titleId: z.undefined().optional() }),
]);

export const storyInputSchema = z.intersection(
  target,
  z.object({
    model: storyModelSchema,
    showRating: z.boolean(),
    showDate: z.boolean(),
  }),
);
export type StoryInput = z.infer<typeof storyInputSchema>;
