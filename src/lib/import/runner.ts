import type { ImportEntry, ImportItem } from "@/contracts/import";
import { IMPORT_BATCH_MAX_ITEMS } from "@/contracts/import";
import type { ImportCounts } from "@/domain/import/apply";
import type { ImportConflicts } from "@/domain/import/plan";
import type { Result } from "@/domain/result";
import type { ImportFormat, ImportSourceId } from "./detect";

// Orquestra a importação no navegador (#224): casa os itens com o catálogo em
// lotes, mostra a prévia (só contagens) e grava em lotes depois do "Importar".
// As ações do servidor entram por `ImportApi` (testável sem rede).

export type ImportApi = {
  match(items: ImportItem[]): Promise<Result<unknown[], string>>;
  preview(
    entries: ImportEntry[],
  ): Promise<Result<ImportCounts & { conflicts: ImportConflicts }, string>>;
  apply(input: {
    batchId: string | null;
    source: ImportSourceId;
    fileFormat: ImportFormat;
    entries: ImportEntry[];
  }): Promise<Result<ImportCounts & { batchId: string }, string>>;
  finish(batchId: string): Promise<Result<{ batchId: string }, string>>;
};

export type Phase = "matching" | "previewing" | "applying" | "uploading";
export type Progress = {
  phase: Phase;
  done: number;
  total: number;
  waiting: boolean;
};

export type Preview = ImportCounts & { conflicts: ImportConflicts };

export class ImportRunError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ImportRunError";
  }
}

export const RATE_LIMIT_WAIT_MS = 12_000;
const MAX_RATE_RETRIES = 30;

export function chunk<T>(
  list: readonly T[],
  size = IMPORT_BATCH_MAX_ITEMS,
): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

type Hooks = {
  onProgress: (p: Progress) => void;
  signal?: AbortSignal;
  // Para teste: troca a espera real.
  sleep?: (ms: number) => Promise<void>;
};

const defaultSleep = (ms: number) =>
  new Promise<void>((r) => setTimeout(r, ms));

// O servidor limita as chamadas por minuto; em vez de falhar, espera e tenta
// de novo (a pessoa vê "aguardando" na barra).
async function call<T>(
  fn: () => Promise<Result<T, string>>,
  phase: Phase,
  state: { done: number; total: number },
  hooks: Hooks,
): Promise<T> {
  const sleep = hooks.sleep ?? defaultSleep;
  for (let attempt = 0; ; attempt++) {
    if (hooks.signal?.aborted)
      throw new ImportRunError("ABORTED", "Cancelado.");
    const r = await fn();
    // Cancelado enquanto a chamada estava em voo: não mexe mais na tela.
    if (hooks.signal?.aborted)
      throw new ImportRunError("ABORTED", "Cancelado.");
    if (r.ok) {
      hooks.onProgress({ phase, ...state, waiting: false });
      return r.value;
    }
    if (r.error.code !== "RATE_LIMITED" || attempt >= MAX_RATE_RETRIES) {
      throw new ImportRunError(r.error.code, r.error.message);
    }
    hooks.onProgress({ phase, ...state, waiting: true });
    await sleep(RATE_LIMIT_WAIT_MS);
  }
}

// Itens da mesma série ficam no mesmo lote (ordem estável): o servidor
// consulta e prepara cada série uma vez por lote, e não uma vez por lote em
// que ela aparece. Reduz consultas ao catálogo e ao banco nas três fases (#656).
export function groupBySeries<T extends ImportItem>(items: readonly T[]): T[] {
  const first = new Map<number, number>();
  const keyOf = (item: T): number | null =>
    item.kind === "episode"
      ? item.seriesTvdb
      : item.kind === "series"
        ? item.tvdb
        : null;
  items.forEach((item, i) => {
    const k = keyOf(item);
    if (k !== null && !first.has(k)) first.set(k, i);
  });
  const rank = (item: T, i: number) => {
    const k = keyOf(item);
    return k === null ? i : (first.get(k) ?? i);
  };
  return items
    .map((item, i) => ({ item, i, r: rank(item, i) }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map((x) => x.item);
}

export async function matchAll(
  items: readonly ImportItem[],
  api: ImportApi,
  hooks: Hooks,
): Promise<ImportEntry[]> {
  const batches = chunk(groupBySeries(items));
  const entries: ImportEntry[] = [];
  let done = 0;
  hooks.onProgress({
    phase: "matching",
    done,
    total: items.length,
    waiting: false,
  });
  for (const batch of batches) {
    const matches = await call(
      () => api.match(batch),
      "matching",
      { done, total: items.length },
      hooks,
    );
    if (matches.length !== batch.length) {
      throw new ImportRunError(
        "INVALID_INPUT",
        "Resposta inesperada do catálogo.",
      );
    }
    batch.forEach((item, i) =>
      entries.push({ item, match: matches[i] } as ImportEntry),
    );
    done += batch.length;
    hooks.onProgress({
      phase: "matching",
      done,
      total: items.length,
      waiting: false,
    });
  }
  return entries;
}

const ZERO: Preview = {
  imported: 0,
  merged: 0,
  ignored: 0,
  unmatched: 0,
  conflicts: {
    episodesAlreadyWatched: 0,
    moviesAlreadyWatched: 0,
    titlesAlreadyInLibrary: 0,
    ratingsKept: 0,
    statesKept: 0,
    datesFilled: 0,
    ratingsFilled: 0,
    seriesPromoted: 0,
    rewatchesAdded: 0,
  },
};

function addConflicts(a: ImportConflicts, b: ImportConflicts): ImportConflicts {
  return {
    episodesAlreadyWatched: a.episodesAlreadyWatched + b.episodesAlreadyWatched,
    moviesAlreadyWatched: a.moviesAlreadyWatched + b.moviesAlreadyWatched,
    titlesAlreadyInLibrary: a.titlesAlreadyInLibrary + b.titlesAlreadyInLibrary,
    ratingsKept: a.ratingsKept + b.ratingsKept,
    statesKept: a.statesKept + b.statesKept,
    datesFilled: a.datesFilled + b.datesFilled,
    ratingsFilled: a.ratingsFilled + b.ratingsFilled,
    seriesPromoted: a.seriesPromoted + b.seriesPromoted,
    rewatchesAdded: a.rewatchesAdded + b.rewatchesAdded,
  };
}

export function addCounts<T extends ImportCounts>(
  a: ImportCounts,
  b: T,
): ImportCounts {
  return {
    imported: a.imported + b.imported,
    merged: a.merged + b.merged,
    ignored: a.ignored + b.ignored,
    unmatched: a.unmatched + b.unmatched,
  };
}

export async function previewAll(
  entries: readonly ImportEntry[],
  api: ImportApi,
  hooks: Hooks,
): Promise<Preview> {
  let total: Preview = ZERO;
  let done = 0;
  for (const batch of chunk(entries)) {
    const r = await call(
      () => api.preview(batch),
      "previewing",
      { done, total: entries.length },
      hooks,
    );
    total = {
      ...addCounts(total, r),
      conflicts: addConflicts(total.conflicts, r.conflicts),
    };
    done += batch.length;
    hooks.onProgress({
      phase: "previewing",
      done,
      total: entries.length,
      waiting: false,
    });
  }
  return total;
}

export type ApplyOutcome = ImportCounts & { batchId: string };

export async function applyAll(
  entries: readonly ImportEntry[],
  meta: { source: ImportSourceId; fileFormat: ImportFormat },
  api: ImportApi,
  hooks: Hooks,
): Promise<ApplyOutcome> {
  let batchId: string | null = null;
  let counts: ImportCounts = {
    imported: 0,
    merged: 0,
    ignored: 0,
    unmatched: 0,
  };
  let done = 0;
  for (const batch of chunk(entries)) {
    const r = await call(
      () => api.apply({ batchId, ...meta, entries: batch }),
      "applying",
      { done, total: entries.length },
      hooks,
    );
    batchId = r.batchId;
    counts = addCounts(counts, r);
    done += batch.length;
    hooks.onProgress({
      phase: "applying",
      done,
      total: entries.length,
      waiting: false,
    });
  }
  if (!batchId)
    throw new ImportRunError("INVALID_INPUT", "Nada para importar.");
  const finalBatchId = batchId;
  await call(
    () => api.finish(finalBatchId),
    "applying",
    { done, total: entries.length },
    hooks,
  );
  return { ...counts, batchId: finalBatchId };
}

export type QueueApi = {
  start(input: {
    source: ImportSourceId;
    fileFormat: ImportFormat;
    total: number;
  }): Promise<Result<{ batchId: string }, string>>;
  chunk(input: {
    batchId: string;
    position: number;
    entries: ImportEntry[];
  }): Promise<Result<null, string>>;
  seal(batchId: string): Promise<Result<{ batchId: string }, string>>;
  cancel(batchId: string): Promise<Result<null, string>>;
};

// Manda os itens casados para o servidor gravar em segundo plano (#580).
export async function enqueueAll(
  entries: readonly ImportEntry[],
  meta: { source: ImportSourceId; fileFormat: ImportFormat },
  api: QueueApi,
  hooks: Hooks,
): Promise<string> {
  const state = { done: 0, total: entries.length };
  // Guardado fora do `call`: cancelar com a chamada em voo não pode perder o
  // id do envio já aberto no servidor.
  let opened: string | null = null;
  try {
    const { batchId } = await call(
      async () => {
        const r = await api.start({ ...meta, total: entries.length });
        if (r.ok) opened = r.value.batchId;
        return r;
      },
      "uploading",
      state,
      hooks,
    );
    for (const [position, batch] of chunk(entries).entries()) {
      await call(
        () => api.chunk({ batchId, position, entries: batch }),
        "uploading",
        state,
        hooks,
      );
      state.done += batch.length;
      hooks.onProgress({ phase: "uploading", ...state, waiting: false });
    }
    await call(() => api.seal(batchId), "uploading", state, hooks);
    return batchId;
  } catch (error) {
    // Envio que não terminou não fica segurando o próximo.
    if (opened) await api.cancel(opened).catch(() => {});
    throw error;
  }
}
