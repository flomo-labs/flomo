import type { ImportWatch } from "@/contracts/import";
import type { CatalogRef } from "../catalog/types";
import type { WatchedItem } from "./plan";
import type { LibraryStatus, WatchedAtPrecision } from "../library/values";
import type {
  ImportBatchStatus,
  ImportChangeField,
  ImportJobStatus,
  ImportSource,
  ImportUnmatchedKind,
  ImportUnmatchedReason,
  ImportUnmatchedResolution,
} from "./values";

// Origem gravada nos eventos de visto de um lote importado.
export type ImportWatchSource =
  "import_tvtime" | "import_letterboxd" | "import_suitetv" | "import_bingers";

// Porta da gravação da importação (#223), implementada em infra/. Roda dentro
// do `withUser` (RLS), numa transação só por chamada: ou grava o lote de itens
// inteiro, ou nada.

export type ImportBatchRow = {
  id: string;
  source: ImportSource;
  fileFormat: string;
  status: ImportBatchStatus;
  importedCount: number;
  mergedCount: number;
  ignoredCount: number;
  unmatchedCount: number;
  createdAt: Date;
  finishedAt: Date | null;
  undoneAt: Date | null;
};

// Situação do título na biblioteca; `importBatchId` diz se foi este lote que
// o pôs lá (só então o arquivo pode ajustar o estado depois).
export type LibraryEntry = {
  status: LibraryStatus;
  importBatchId: string | null;
};

export type NewImportEvent = {
  titleId: string;
  episodeId: string | null;
  watchedAt: Date | null;
  precision: WatchedAtPrecision;
  externalRef: string;
  // Vez mais antiga que a atual do item: entra atrás dela na ordem dos
  // registros, para não tomar o lugar da data mostrada.
  beforeExisting?: boolean;
  // Nota do arquivo; é o que o desfazer usa para achar a nota criada pelo lote.
  halfStars: number | null;
};

export type NewImportRating = {
  titleId: string;
  episodeId: string | null;
  halfStars: number;
};

// Pendência como a #221 a guarda, com o que o arquivo dizia sobre o item.
export type ImportPendingRow = {
  id: string;
  batchId: string;
  kind: ImportUnmatchedKind;
  rawTitle: string;
  // Id da série no arquivo (#582); nulo em filme e em pendência antiga.
  seriesTvdb: number | null;
  year: number | null;
  seasonNumber: number | null;
  episodeNumber: number | null;
  reason: ImportUnmatchedReason;
  resolution: ImportUnmatchedResolution;
  watchedAt: Date | null;
  watchedAtPrecision: WatchedAtPrecision | null;
  ratingHalfStars: number | null;
  // Vezes reassistidas além de `watchedAt`; nulo sem repetição.
  extraWatches: ImportWatch[] | null;
  watched: boolean | null;
  watchlist: boolean | null;
  seriesState: "watchlist" | "paused" | "dropped" | null;
  candidates: {
    ref: CatalogRef;
    title: string;
    // Pôster e nome original, para reconhecer o título; ausentes em pendências
    // gravadas antes de existirem.
    originalTitle?: string | null;
    posterPath?: string | null;
    releaseDate: string | null;
  }[];
  preselected: CatalogRef | null;
};

export type NewImportChange = {
  field: ImportChangeField;
  titleId: string;
  episodeId: string | null;
  eventId?: string | null;
  prevValue: string | null;
  newValue: string | null;
};

export type NewImportPending = Omit<
  ImportPendingRow,
  "id" | "batchId" | "resolution"
>;

export interface ImportRepository {
  createBatch(
    userId: string,
    source: ImportSource,
    fileFormat: string,
  ): Promise<string>;
  // Trava a linha do lote até o fim da transação (chamadas simultâneas do
  // mesmo lote esperam uma pela outra).
  lockBatch(userId: string, batchId: string): Promise<ImportBatchRow | null>;
  addBatchCounts(
    userId: string,
    batchId: string,
    counts: {
      imported: number;
      merged: number;
      ignored: number;
      unmatched: number;
    },
  ): Promise<void>;
  finishBatch(userId: string, batchId: string): Promise<void>;
  // Lotes da pessoa que ainda têm item sem decisão.
  listPendingBatchIds(userId: string): Promise<string[]>;
  listBatches(userId: string, limit: number): Promise<ImportBatchRow[]>;
  // Quantas importações a pessoa começou desde `since` (teto diário, #656).
  countBatchesSince(userId: string, since: Date): Promise<number>;

  // Episódios do catálogo do título por temporada e número. Chave
  // `${temporada}:${número}`.
  findEpisodeIds(
    titleId: string,
    wanted: readonly { season: number; number: number }[],
  ): Promise<Map<string, string>>;

  // O que a pessoa já tem (consultas em lote).
  findWatchedEpisodeIds(
    userId: string,
    episodeIds: readonly string[],
  ): Promise<Set<string>>;
  findWatchedMovieTitleIds(
    userId: string,
    titleIds: readonly string[],
  ): Promise<Set<string>>;
  findLibraryEntries(
    userId: string,
    titleIds: readonly string[],
  ): Promise<Map<string, LibraryEntry>>;

  // O que já está preenchido nos itens vistos (#584), por `ep:<episódio>` ou
  // `mv:<título>`, para a importação só preencher o que está vazio.
  findWatchedDetails(
    userId: string,
    episodeIds: readonly string[],
    movieTitleIds: readonly string[],
  ): Promise<Map<string, WatchedItem>>;

  // Escritas. Nunca sobrescrevem: o que já existe fica como está.
  insertLibraryEntries(
    userId: string,
    batchId: string,
    rows: readonly { titleId: string; status: LibraryStatus }[],
  ): Promise<void>;
  // Só muda o status quando o atual está em `replaceable`.
  updateLibraryStatus(
    userId: string,
    titleId: string,
    status: LibraryStatus,
    replaceable: readonly LibraryStatus[],
  ): Promise<void>;
  insertProgress(
    userId: string,
    batchId: string,
    rows: readonly {
      titleId: string;
      episodeId: string;
      watchedAt: Date | null;
    }[],
  ): Promise<void>;
  insertEvents(
    userId: string,
    batchId: string,
    source: ImportWatchSource,
    events: readonly NewImportEvent[],
  ): Promise<void>;
  // A nota existente vence: só preenche quem não tem. Devolve as chaves
  // (`ep:<episódio>` ou `mv:<título>`) das notas que criou de fato, para o
  // histórico só marcar com a nota o que o desfazer pode apagar.
  insertRatingsIfAbsent(
    userId: string,
    rows: readonly NewImportRating[],
  ): Promise<Set<string>>;

  // Preenche só o que está vazio (`watched_at` nulo) e devolve se mudou.
  fillEventDate(
    userId: string,
    eventId: string,
    watchedAt: Date,
    precision: WatchedAtPrecision,
  ): Promise<boolean>;
  // Leva a data do progresso para `watchedAt` se estiver vazia ou for mais
  // antiga. Devolve a anterior, ou nulo se nada mudou.
  advanceProgressDate(
    userId: string,
    episodeId: string,
    watchedAt: Date,
  ): Promise<{ previous: Date | null } | null>;
  // Guarda o que o lote mudou em item que já existia, para o desfazer.
  recordChanges(
    userId: string,
    batchId: string,
    rows: readonly NewImportChange[],
  ): Promise<void>;

  insertPending(
    userId: string,
    batchId: string,
    rows: readonly NewImportPending[],
  ): Promise<void>;
  listPending(
    userId: string,
    batchId: string,
    resolution: ImportUnmatchedResolution,
  ): Promise<ImportPendingRow[]>;
  findPending(userId: string, id: string): Promise<ImportPendingRow | null>;
  setPendingResolution(
    userId: string,
    id: string,
    resolution: ImportUnmatchedResolution,
  ): Promise<void>;

  // Desfaz o lote inteiro e devolve quantos registros apagou. Não toca no
  // que a pessoa já tinha antes nem no que fez depois fora do lote.
  undoBatch(userId: string, batchId: string): Promise<number>;
  // Apaga o material do desfazer dos lotes da pessoa criados antes da data (#644).
  purgeUndoData(userId: string, createdBefore: Date): Promise<void>;
}

// Fila da importação em segundo plano (#580). Uma linha por lote: os itens
// casados ficam guardados em partes até o servidor gravar. Roda dentro do
// `withUser` (RLS), como o resto da importação.
export type ImportJobRow = {
  batchId: string;
  status: ImportJobStatus;
  totalItems: number;
  doneItems: number;
  attempts: number;
  errorCode: string | null;
  leaseUntil: Date | null;
  updatedAt: Date;
};

export interface ImportJobRepository {
  createJob(userId: string, batchId: string, total: number): Promise<void>;
  // O envio em andamento da pessoa (há no máximo um).
  findActiveJob(userId: string): Promise<ImportJobRow | null>;
  latestJob(userId: string): Promise<ImportJobRow | null>;
  // Trava a linha até o fim da transação.
  lockJob(userId: string, batchId: string): Promise<ImportJobRow | null>;
  // Repetir o envio da mesma parte não muda nada.
  addChunk(
    userId: string,
    batchId: string,
    position: number,
    entries: unknown[],
  ): Promise<void>;
  queuedItems(userId: string, batchId: string): Promise<number>;
  nextChunk(
    userId: string,
    batchId: string,
  ): Promise<{ position: number; entries: unknown } | null>;
  // Apaga a parte gravada, soma os itens feitos e renova o prazo de quem grava.
  completeChunk(
    userId: string,
    batchId: string,
    position: number,
    items: number,
    leaseUntil: Date,
  ): Promise<void>;
  queueJob(userId: string, batchId: string): Promise<void>;
  // Encerra o envio e apaga o que ainda estiver guardado.
  closeJob(
    userId: string,
    batchId: string,
    status: "done" | "failed",
    errorCode: string | null,
  ): Promise<void>;
  // Só marca como interrompido o lote que ainda está em andamento.
  failBatch(userId: string, batchId: string): Promise<void>;
  // Verdadeiro se o lote estava na fila e sem ninguém gravando.
  claim(
    userId: string,
    batchId: string,
    now: Date,
    leaseUntil: Date,
  ): Promise<boolean>;
  // Solta o lote. Com `retryAt`, a execução falhou: conta uma tentativa e
  // ninguém pega o lote antes dessa hora. Devolve o total de tentativas.
  release(
    userId: string,
    batchId: string,
    retryAt: Date | null,
  ): Promise<number>;
  notifyDone(batchId: string): Promise<void>;
}
