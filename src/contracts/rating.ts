import { z } from "zod";

// Meia estrela em decimos de estrela: 1 a 10 (7 = 3,5 estrelas).
export const halfStarsSchema = z.number().int().min(1).max(10);

export type HalfStars = z.infer<typeof halfStarsSchema>;

// Entradas dos casos de uso de nota (Fase 1.5). Só filme e episódio recebem
// nota; série e temporada mostram a média (docs/regras-de-negocio.md).
export const setRatingInputSchema = z.union([
  z.object({ titleId: z.uuid(), halfStars: halfStarsSchema }),
  z.object({ episodeId: z.uuid(), halfStars: halfStarsSchema }),
]);

export const deleteRatingInputSchema = z.union([
  z.object({ titleId: z.uuid() }),
  z.object({ episodeId: z.uuid() }),
]);

export const titleRatingsInputSchema = z.object({ titleId: z.uuid() });

// Um passo do "Não sei que nota dar": o item avaliado, a sessão (criada por
// quem chama) e, a partir da segunda chamada, a resposta sobre o item
// oferecido antes. `subject` = gostou mais do item avaliado, `other` = do
// oferecido.
const comparisonItemSchema = z.union([
  z.strictObject({ titleId: z.uuid() }),
  z.strictObject({ episodeId: z.uuid() }),
]);

export const comparisonAnswerSchema = z.enum(["subject", "other", "same", "skip"]);

export const compareRatingInputSchema = z.object({
  item: comparisonItemSchema,
  sessionId: z.uuid(),
  answer: z
    .object({ other: comparisonItemSchema, choice: comparisonAnswerSchema })
    .optional(),
});

export type ComparisonAnswer = z.infer<typeof comparisonAnswerSchema>;
