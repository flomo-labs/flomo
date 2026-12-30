// Importação de histórico de outros serviços (#221). Valores guardados nos
// lotes e nas pendências; os CHECKs do banco usam estas mesmas listas.

// Origem do lote. Combina com `WATCH_EVENT_SOURCES` (`import_<origem>`).
export const IMPORT_SOURCES = [
  "tvtime",
  "letterboxd",
  "trakt",
  "csv",
  "suitetv",
  "bingers",
] as const;
export type ImportSource = (typeof IMPORT_SOURCES)[number];

// Situação do lote: `applying` enquanto grava em lotes; `applied` quando
// terminou; `undone` depois de desfeito; `failed` se parou no meio (o que
// já foi gravado continua ligado ao lote e pode ser desfeito).
export const IMPORT_BATCH_STATUSES = [
  "applying",
  "applied",
  "undone",
  "failed",
] as const;
export type ImportBatchStatus = (typeof IMPORT_BATCH_STATUSES)[number];

export const IMPORT_UNMATCHED_KINDS = ["series", "episode", "movie"] as const;
export type ImportUnmatchedKind = (typeof IMPORT_UNMATCHED_KINDS)[number];

// Por que o item não casou: `no_match` (nada no catálogo), `ambiguous`
// (mais de um candidato) ou `invalid` (dados que não deu para usar).
export const IMPORT_UNMATCHED_REASONS = [
  "no_match",
  "ambiguous",
  "invalid",
] as const;
export type ImportUnmatchedReason = (typeof IMPORT_UNMATCHED_REASONS)[number];

// O que a pessoa decidiu sobre a pendência.
export const IMPORT_UNMATCHED_RESOLUTIONS = [
  "pending",
  "confirmed",
  "ignored",
] as const;
export type ImportUnmatchedResolution =
  (typeof IMPORT_UNMATCHED_RESOLUTIONS)[number];

// Tamanho máximo do texto original guardado numa pendência.
export const IMPORT_RAW_TITLE_MAX = 300;
// Tamanho máximo da chave de origem (ex.: `tvtime:ep:12345`).
export const IMPORT_EXTERNAL_REF_MAX = 120;
// Tamanho máximo do nome do formato detectado (ex.: `tvtime_gdpr`).
export const IMPORT_FILE_FORMAT_MAX = 40;

// Campos que o lote pode ter mudado em item que a pessoa já tinha (#584); o
// banco tem os mesmos em CHECK (`import_changes`).
export const IMPORT_CHANGE_FIELDS = [
  "status",
  "progress_watched_at",
  "event_watched_at",
  "rating",
] as const;
export type ImportChangeField = (typeof IMPORT_CHANGE_FIELDS)[number];

// Fila da importação em segundo plano (#580). `uploading`: o navegador ainda
// envia os itens. `queued`: o servidor grava. `done` e `failed` são finais.
export const IMPORT_JOB_STATUSES = [
  "uploading",
  "queued",
  "done",
  "failed",
] as const;
export type ImportJobStatus = (typeof IMPORT_JOB_STATUSES)[number];
