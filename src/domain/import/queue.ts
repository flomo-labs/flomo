import { fail, ok, type Result } from "../result";
import type { AuthenticatedUser } from "../user";
import {
  commitImport,
  finishImport,
  openBatch,
  type ImportDeps,
  type ImportErrorCode,
  type Prepared,
} from "./apply";
import type { ImportJobRepository, NewImportPending } from "./ports";
import type { ImportSource } from "./values";

// Importação em segundo plano (#580). Depois da prévia, o navegador envia os
// itens casados em partes e o servidor grava uma parte por transação: ou a
// parte é gravada e sai da fila, ou continua lá para a próxima tentativa.

export type QueueDeps = ImportDeps & { jobs: ImportJobRepository };

export type QueueErrorCode =
  ImportErrorCode | "IMPORT_IN_PROGRESS" | "JOB_NOT_FOUND";

// Envio sem parte nova há mais que isto foi largado (aba fechada no meio).
export const IMPORT_UPLOAD_STALE_MS = 2 * 60_000;
// Prazo de quem está gravando: renovado a cada parte.
export const IMPORT_LEASE_MS = 2 * 60_000;
// Espera depois de uma falha (catálogo fora do ar, por exemplo).
export const IMPORT_RETRY_DELAY_MS = 60_000;
// Tentativas seguidas sem avançar antes de desistir.
export const IMPORT_MAX_ATTEMPTS = 5;

export async function startImportJob(
  deps: QueueDeps,
  user: AuthenticatedUser,
  params: { source: ImportSource; fileFormat: string; total: number },
): Promise<Result<{ batchId: string }, QueueErrorCode>> {
  const active = await deps.jobs.findActiveJob(user.id);
  if (active) {
    const batch = await deps.imports.lockBatch(user.id, active.batchId);
    const undone = batch?.status === "undone";
    const abandoned =
      active.status === "uploading" &&
      deps.now().getTime() - active.updatedAt.getTime() >
        IMPORT_UPLOAD_STALE_MS;
    if (!undone && !abandoned) {
      return fail(
        "IMPORT_IN_PROGRESS",
        "Já existe uma importação em andamento. Espere ela terminar.",
      );
    }
    await deps.jobs.closeJob(
      user.id,
      active.batchId,
      "failed",
      undone ? "BATCH_UNDONE" : "ABANDONED",
    );
    await deps.jobs.failBatch(user.id, active.batchId);
  }
  const opened = await openBatch(deps, user, params.source, params.fileFormat);
  if (!opened.ok) return opened;
  await deps.jobs.createJob(user.id, opened.value, params.total);
  return ok({ batchId: opened.value });
}

export async function addImportChunk(
  deps: QueueDeps,
  user: AuthenticatedUser,
  params: { batchId: string; position: number; entries: unknown[] },
): Promise<Result<null, QueueErrorCode>> {
  const job = await deps.jobs.lockJob(user.id, params.batchId);
  if (!job || job.status !== "uploading") {
    return fail("JOB_NOT_FOUND", "Envio não encontrado. Tente de novo.");
  }
  await deps.jobs.addChunk(
    user.id,
    params.batchId,
    params.position,
    params.entries,
  );
  return ok(null);
}

// Fim do envio: só entra na fila se chegaram todos os itens.
export async function sealImportJob(
  deps: QueueDeps,
  user: AuthenticatedUser,
  batchId: string,
): Promise<Result<{ batchId: string }, QueueErrorCode>> {
  const job = await deps.jobs.lockJob(user.id, batchId);
  if (!job || job.status === "failed") {
    return fail("JOB_NOT_FOUND", "Envio não encontrado. Tente de novo.");
  }
  if (job.status === "uploading") {
    if ((await deps.jobs.queuedItems(user.id, batchId)) !== job.totalItems) {
      return fail("INVALID_INPUT", "O envio chegou incompleto.");
    }
    await deps.jobs.queueJob(user.id, batchId);
  }
  return ok({ batchId });
}

// A pessoa cancelou ou o envio falhou: nada mais é gravado deste lote, e o que
// já tiver sido fica no histórico, com desfazer.
export async function cancelImportJob(
  deps: QueueDeps,
  user: AuthenticatedUser,
  batchId: string,
): Promise<Result<null, QueueErrorCode>> {
  const job = await deps.jobs.lockJob(user.id, batchId);
  if (job?.status === "uploading" || job?.status === "queued") {
    await deps.jobs.closeJob(user.id, batchId, "failed", "CANCELLED");
    await deps.jobs.failBatch(user.id, batchId);
  }
  return ok(null);
}

export type ChunkCommit = {
  batchId: string;
  position: number;
  items: number;
  source: ImportSource;
  fileFormat: string;
  prepared: readonly Prepared[];
  pending: readonly NewImportPending[];
  skipped: number;
};

// Grava uma parte e a tira da fila na mesma transação. Se outra execução já a
// gravou, não faz nada.
export async function commitImportChunk(
  deps: QueueDeps,
  user: AuthenticatedUser,
  chunk: ChunkCommit,
): Promise<Result<null, QueueErrorCode>> {
  const job = await deps.jobs.lockJob(user.id, chunk.batchId);
  if (!job || job.status !== "queued") {
    return fail("JOB_NOT_FOUND", "Envio não encontrado.");
  }
  const next = await deps.jobs.nextChunk(user.id, chunk.batchId);
  if (next?.position !== chunk.position) return ok(null);
  const committed = await commitImport(deps, user, chunk);
  if (!committed.ok) return committed;
  await deps.jobs.completeChunk(
    user.id,
    chunk.batchId,
    chunk.position,
    chunk.items,
    new Date(deps.now().getTime() + IMPORT_LEASE_MS),
  );
  return ok(null);
}

// Sem partes na fila: conclui o lote e avisa a pessoa.
export async function completeImportJob(
  deps: QueueDeps,
  user: AuthenticatedUser,
  batchId: string,
): Promise<Result<null, QueueErrorCode>> {
  const finished = await finishImport(deps, user, batchId);
  if (!finished.ok) return finished;
  await deps.jobs.closeJob(user.id, batchId, "done", null);
  await deps.jobs.notifyDone(batchId);
  return ok(null);
}
