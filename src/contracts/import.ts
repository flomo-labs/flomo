import { z } from "zod";
import { catalogRefSchema } from "./catalog";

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

// Vezes reassistidas além da primeira (`watchedAt` e `precision` do item). O
// que passar do limite é descartado pelo parser.
export const IMPORT_MAX_EXTRA_WATCHES = 50;
export const importWatchSchema = z.object({
  watchedAt: watchedAtSchema,
  precision: precisionSchema,
});
export type ImportWatch = z.infer<typeof importWatchSchema>;
const extraWatchesSchema = z
  .array(importWatchSchema)
  .max(IMPORT_MAX_EXTRA_WATCHES)
  .optional();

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
  extraWatches: extraWatchesSchema,
});

export const importMovieItemSchema = z.object({
  kind: z.literal("movie"),
  // Id do TMDB quando o arquivo já traz (Suite TV): casa direto.
  tmdb: idSchema.nullable().optional(),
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
  extraWatches: extraWatchesSchema,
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

// Gravação do lote (#223). O navegador manda de volta cada item junto com o
// resultado do casamento (`matchImportBatch`); o servidor valida tudo e nunca
// confia na forma: o item do catálogo é conferido de novo no provedor.
const candidateSchema = z.object({
  ref: catalogRefSchema,
  title: titleSchema,
  // Para a pessoa reconhecer o título na fila de pendências (pôster e nome
  // original). Opcionais: pendências antigas não têm.
  originalTitle: titleSchema.nullish(),
  posterPath: z
    .string()
    .regex(/^\/[A-Za-z0-9_-]{1,100}\.[A-Za-z0-9]{2,5}$/)
    .nullish(),
  // Mesmo formato do resultado da busca (`SearchItem`); o resto é descartado.
  releaseDate: z.string().max(10).nullable(),
});
export const IMPORT_MAX_CANDIDATES = 5;

// União simples (não `discriminatedUnion("status")`): três variantes têm
// `status: "matched"` e o zod 4 recusa discriminante repetido no primeiro parse.
export const importMatchSchema = z.union([
  z.object({
    status: z.literal("matched"),
    kind: z.literal("series"),
    ref: catalogRefSchema,
  }),
  z.object({
    status: z.literal("matched"),
    kind: z.literal("episode"),
    show: catalogRefSchema,
    season: z.number().int().min(0).max(1000),
    number: z.number().int().min(0).max(100_000),
  }),
  z.object({
    status: z.literal("matched"),
    kind: z.literal("movie"),
    ref: catalogRefSchema,
  }),
  z.object({
    status: z.literal("unmatched"),
    kind: z.enum(["series", "episode", "movie"]),
    reason: z.enum(["no_match", "ambiguous"]),
    candidates: z.array(candidateSchema).max(IMPORT_MAX_CANDIDATES),
    preselected: catalogRefSchema.nullable(),
  }),
  // Especial que o catálogo não tem: não grava nem vai para a fila.
  z.object({ status: z.literal("skipped"), kind: z.literal("episode") }),
]);
export type ImportMatch = z.infer<typeof importMatchSchema>;

export const importEntrySchema = z.object({
  item: importItemSchema,
  match: importMatchSchema,
});
export type ImportEntry = z.infer<typeof importEntrySchema>;

export const IMPORT_APPLY_SOURCES = [
  "tvtime",
  "letterboxd",
  "suitetv",
  "bingers",
] as const;

export const importApplyInputSchema = z.object({
  // `null` na primeira chamada: o servidor cria o lote e devolve o id.
  batchId: z.uuid().nullable(),
  source: z.enum(IMPORT_APPLY_SOURCES),
  // Formato detectado no arquivo (ex.: `tvtime_gdpr`).
  fileFormat: z.string().trim().min(1).max(40),
  entries: z.array(importEntrySchema).min(1).max(IMPORT_BATCH_MAX_ITEMS),
});
export type ImportApplyInput = z.infer<typeof importApplyInputSchema>;

// Prévia: mesmos itens, só leitura (nada é gravado).
export const importPreviewInputSchema = z.object({
  entries: z.array(importEntrySchema).min(1).max(IMPORT_BATCH_MAX_ITEMS),
});

// Fila em segundo plano (#580): depois da prévia, o navegador só envia os itens
// já casados, em partes, e o servidor grava.
export const IMPORT_QUEUE_MAX_ITEMS = 100_000;

export const importQueueStartSchema = z.object({
  source: z.enum(IMPORT_APPLY_SOURCES),
  fileFormat: z.string().trim().min(1).max(40),
  total: z.number().int().min(1).max(IMPORT_QUEUE_MAX_ITEMS),
});

export const importEntriesSchema = z
  .array(importEntrySchema)
  .min(1)
  .max(IMPORT_BATCH_MAX_ITEMS);

export const importQueueChunkSchema = z.object({
  batchId: z.uuid(),
  position: z
    .number()
    .int()
    .min(0)
    .max(IMPORT_QUEUE_MAX_ITEMS / IMPORT_BATCH_MAX_ITEMS),
  entries: importEntriesSchema,
});

export const importFinishInputSchema = z.object({ batchId: z.uuid() });
export const importUndoInputSchema = z.object({ batchId: z.uuid() });

export const importResolveInputSchema = z.object({
  id: z.uuid(),
  // `confirm_other`: título escolhido na busca, fora dos candidatos (#574).
  action: z.enum(["confirm", "confirm_other", "ignore"]),
  // Candidato escolhido ao confirmar (cai no pré-selecionado se omitido,
  // menos em `confirm_other`, que exige o título).
  ref: catalogRefSchema.optional(),
});

// Resolve de uma vez as pendências de episódio da mesma série do arquivo.
export const importResolveGroupInputSchema = z.object({
  id: z.uuid(),
  action: z.enum(["confirm_other", "ignore"]),
  ref: catalogRefSchema.optional(),
});

// Busca no catálogo para uma pendência (#574): o tipo (filme ou série) vem da
// própria pendência, não do cliente.
// 1 porque há títulos com um caractere só ("M", "V"). Vazio não busca.
export const IMPORT_SEARCH_MIN_LENGTH = 1;
export const IMPORT_SEARCH_MAX_LENGTH = 100;
export const importSearchInputSchema = z.object({
  id: z.uuid(),
  query: z
    .string()
    .trim()
    .min(IMPORT_SEARCH_MIN_LENGTH)
    .max(IMPORT_SEARCH_MAX_LENGTH),
});
