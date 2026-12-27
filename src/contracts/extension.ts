import { z } from "zod";
import { catalogRefSchema } from "./catalog";

// Contrato da extensão de navegador (#225): os tokens e o pedido de marcar
// como assistido (`POST /api/extensao/assistidos`).

export const EXTENSION_TOKEN_PREFIX = "flomo_ext_";

// O valor do token: o prefixo e 32 bytes aleatórios em base64url.
export const extensionTokenSchema = z
  .string()
  .regex(new RegExp(`^${EXTENSION_TOKEN_PREFIX}[A-Za-z0-9_-]{43}$`));

export const createExtensionTokenInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Dê um nome ao token.")
    .max(40, "Use até 40 caracteres."),
});

export const revokeExtensionTokenInputSchema = z.object({
  tokenId: z.uuid(),
});

export const extensionWatchedInputSchema = z
  .object({
    mediaType: z.enum(["movie", "tv"]),
    // O nome como o player mostra.
    title: z.string().trim().min(1).max(200),
    // Quando o player mostra. Sem ele, nomes iguais viram uma pergunta.
    year: z.int().min(1870).max(2200).optional(),
    season: z.int().min(0).max(200).optional(),
    episode: z.int().min(1).max(5000).optional(),
    // Duração do vídeo, para ordenar filmes de mesmo nome.
    durationSeconds: z.int().min(1).max(86_400).optional(),
    // O título escolhido pela pessoa entre os candidatos devolvidos.
    ref: catalogRefSchema.optional(),
  })
  .refine(
    (i) =>
      i.mediaType === "movie" ||
      (i.season !== undefined && i.episode !== undefined),
    "Série precisa de temporada e episódio.",
  )
  .refine(
    (i) => !i.ref || i.ref.mediaType === i.mediaType,
    "O título escolhido não é do mesmo tipo.",
  );
export type ExtensionWatchedInput = z.output<
  typeof extensionWatchedInputSchema
>;
