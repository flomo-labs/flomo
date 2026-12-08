import { z } from "zod";

// As 10 reações de um episódio ou filme (decisão do Renato, #559). O id é o
// que vai para o banco; o rótulo e o emoji ficam na tela.
export const REACTIONS = [
  "chocado",
  "emocionado",
  "entretido",
  "assustado",
  "entediado",
  "empolgado",
  "confuso",
  "tenso",
  "triste",
  "com_raiva",
] as const;

export const reactionSchema = z.enum(REACTIONS);
export type Reaction = z.infer<typeof reactionSchema>;

export const PERSON_NAME_MAX_LENGTH = 200;
export const CHARACTER_MAX_LENGTH = 200;

// Alvo da reação ou do voto: filme (`titleId`) ou episódio (`episodeId`),
// como a nota.
const target = z.union([
  z.object({ titleId: z.uuid() }),
  z.object({ episodeId: z.uuid() }),
]);

export const reactionTargetSchema = target;

export const reactionInputSchema = z.intersection(
  target,
  z.object({ reaction: reactionSchema }),
);

// Voto no personagem favorito: a pessoa do elenco (id do TMDB) e o nome dela
// e do personagem no momento do voto, para a contagem não depender do cache.
export const characterVoteInputSchema = z.intersection(
  target,
  z.object({
    personId: z.string().regex(/^\d{1,12}$/),
    personName: z.string().trim().min(1).max(PERSON_NAME_MAX_LENGTH),
    character: z.string().trim().min(1).max(CHARACTER_MAX_LENGTH).nullable(),
  }),
);
