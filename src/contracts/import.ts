import { z } from "zod";

// Itens normalizados da importação de histórico (#222). O navegador abre o
// arquivo, os parsers (`src/domain/import/`) produzem estes itens e só eles
// vão ao servidor, em lotes. O servidor valida tudo de novo.
export const IMPORT_BATCH_MAX_ITEMS = 100;

const idSchema = z.number().int().positive().max(2_000_000_000);
const imdbSchema = z.string().regex(/^tt[0-9]{5,10}$/);
const titleSchema = z.string().trim().min(1).max(300);
// Meia estrela em décimos de estrela (mesma escala de `halfStarsSchema`).
const halfStarsSchema = z.number().int().min(1).max(10);
const watchedAtSchema = z.iso.datetime({ offset: true }).nullable();
// `exact` (data e hora do arquivo), `day` (só o dia, como no Letterboxd) ou
// `unknown` (sem data confiável).
const precisionSchema = z.enum(["exact", "day", "unknown"]);

export const IMPORT_SERIES_STATES = ["watchlist", "paused", "dropped"] as const;

export const importSeriesItemSchema = z.object({
  kind: z.literal("series"),
  tvdb: idSchema,
  title: titleSchema,
  // `null` = o arquivo não diz nada que mude o estado da série.
  state: z.enum(IMPORT_SERIES_STATES).nullable(),
});

export const importEpisodeItemSchema = z.object({
  kind: z.literal("episode"),
  seriesTvdb: idSchema,
  seriesTitle: titleSchema.nullable(),
  episodeTvdb: idSchema.nullable(),
  season: z.number().int().min(0).max(1000),
  number: z.number().int().min(0).max(100_000),
  watchedAt: watchedAtSchema,
  precision: precisionSchema,
  halfStars: halfStarsSchema.nullable(),
});

export const importMovieItemSchema = z.object({
  kind: z.literal("movie"),
  imdb: imdbSchema.nullable(),
  tvdb: idSchema.nullable(),
  title: titleSchema,
  year: z.number().int().min(1870).max(2200).nullable(),
  // Data de lançamento real do arquivo (ajuda a desempatar títulos iguais).
  releaseYear: z.number().int().min(1870).max(2200).nullable(),
  watched: z.boolean(),
  watchlist: z.boolean(),
  watchedAt: watchedAtSchema,
  precision: precisionSchema,
  halfStars: halfStarsSchema.nullable(),
});

export const importItemSchema = z.discriminatedUnion("kind", [
  importSeriesItemSchema,
  importEpisodeItemSchema,
  importMovieItemSchema,
]);

export const importItemsBatchSchema = z
  .array(importItemSchema)
  .min(1)
  .max(IMPORT_BATCH_MAX_ITEMS);

export type ImportSeriesItem = z.infer<typeof importSeriesItemSchema>;
export type ImportEpisodeItem = z.infer<typeof importEpisodeItemSchema>;
export type ImportMovieItem = z.infer<typeof importMovieItemSchema>;
export type ImportItem = z.infer<typeof importItemSchema>;
