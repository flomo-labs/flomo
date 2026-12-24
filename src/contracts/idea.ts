import { z } from "zod";

// Ideias e votação em /em-breve (#265, épica #909). Regras em
// docs/regras-de-negocio.md, seção Ideias e votação.

export const IDEA_STATUSES = [
  "pending_review",
  "open",
  "exploring",
  "planned",
  "in_development",
  "shipped",
  "declined",
  "merged",
] as const;
export type IdeaStatus = (typeof IDEA_STATUSES)[number];

// O que aparece na lista pública.
export const PUBLISHED_IDEA_STATUSES = [
  "open",
  "exploring",
  "planned",
  "in_development",
  "shipped",
] as const;

// O que ainda aceita voto novo (lançada, recusada e duplicada não aceitam).
export const VOTABLE_IDEA_STATUSES = [
  "open",
  "exploring",
  "planned",
  "in_development",
] as const;

// Fila da moderação (#933): um status ou "published" (os publicados, na ordem
// da página). `IDEA_ORDER_MAX` é o tamanho máximo da ordem manual.
export const IDEA_QUEUE_STATUSES = ["published", ...IDEA_STATUSES] as const;
export type IdeaQueueStatus = (typeof IDEA_QUEUE_STATUSES)[number];
export const IDEA_QUEUE_PAGE_SIZE = 100;
export const IDEA_ORDER_MAX = 200;

export const IDEA_ORIGINS = ["community", "team"] as const;
export type IdeaOrigin = (typeof IDEA_ORIGINS)[number];

export const IDEA_TITLE_MIN_LENGTH = 5;
export const IDEA_TITLE_MAX_LENGTH = 80;
export const IDEA_DESCRIPTION_MAX_LENGTH = 500;
export const IDEA_DECLINE_REASON_MAX_LENGTH = 200;
export const IDEAS_PAGE_SIZE = 20;
export const SIMILAR_IDEAS_LIMIT = 3;

// Texto sem links (anti-abuso): o banco confere de novo.
const LINK = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|br|io|app|ly)\b)/i;
const noLinks = (value: string) => !LINK.test(value);

// Espaços repetidos viram um só; o título normalizado detecta duplicata.
const title = z
  .string()
  .transform((v) => v.trim().replace(/\s+/g, " "))
  .pipe(
    z
      .string()
      .min(IDEA_TITLE_MIN_LENGTH)
      .max(IDEA_TITLE_MAX_LENGTH)
      .refine(noLinks),
  );

export const suggestIdeaInputSchema = z.object({
  title,
  description: z
    .string()
    .transform((v) => v.trim())
    .pipe(z.string().max(IDEA_DESCRIPTION_MAX_LENGTH).refine(noLinks))
    .optional()
    .transform((v) => (v ? v : undefined)),
});
export type SuggestIdeaInput = z.infer<typeof suggestIdeaInputSchema>;

export const IDEA_SORTS = ["top", "recent"] as const;
export type IdeaSort = (typeof IDEA_SORTS)[number];
// "all" é a lista completa; "planned" e "shipped" são os filtros da tela.
export const IDEA_FILTERS = ["all", "planned", "shipped"] as const;
export type IdeaFilter = (typeof IDEA_FILTERS)[number];

export const listIdeasInputSchema = z.object({
  sort: z.enum(IDEA_SORTS).default("top"),
  filter: z.enum(IDEA_FILTERS).default("all"),
  query: z
    .string()
    .transform((v) => v.trim().replace(/\s+/g, " "))
    .pipe(z.string().max(IDEA_TITLE_MAX_LENGTH))
    .optional()
    .transform((v) => (v ? v : undefined)),
  // Posição opaca da próxima página (devolvida por `listIdeas`).
  cursor: z
    .string()
    .regex(/^\d{1,6}$/)
    .optional(),
});
export type ListIdeasInput = z.infer<typeof listIdeasInputSchema>;

export const ideaIdSchema = z.uuid();

export const similarIdeasInputSchema = z.object({ title });

export const reviewIdeaInputSchema = z.object({
  id: z.uuid(),
  status: z.enum([
    "open",
    "exploring",
    "planned",
    "in_development",
    "shipped",
    "declined",
  ]),
  progress: z.number().int().min(0).max(100).optional(),
  reason: z
    .string()
    .transform((v) => v.trim())
    .pipe(z.string().min(1).max(IDEA_DECLINE_REASON_MAX_LENGTH))
    .optional(),
});
export type ReviewIdeaInput = z.infer<typeof reviewIdeaInputSchema>;

export const mergeIdeaInputSchema = z.object({
  id: z.uuid(),
  intoId: z.uuid(),
});

export const ideaQueueInputSchema = z.object({
  status: z.enum(IDEA_QUEUE_STATUSES),
  offset: z.number().int().min(0).default(0),
});
export type IdeaQueueInput = z.infer<typeof ideaQueueInputSchema>;

// A ordem inteira, da primeira à última; vazia limpa a ordem manual.
export const reorderIdeasInputSchema = z.object({
  ids: z
    .array(z.uuid())
    .max(IDEA_ORDER_MAX)
    .refine((ids) => new Set(ids).size === ids.length),
});
