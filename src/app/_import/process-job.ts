import "server-only";
import * as Sentry from "@sentry/nextjs";
import { after } from "next/server";
import { importEntriesSchema } from "@/contracts/import";
import { prepareTargets, splitEntries } from "@/domain/import/apply";
import {
  commitImportChunk,
  completeImportJob,
  IMPORT_LEASE_MS,
  IMPORT_MAX_ATTEMPTS,
  IMPORT_RETRY_DELAY_MS,
  type QueueDeps,
} from "@/domain/import/queue";
import type { ImportSource } from "@/domain/import/values";
import { createCatalogDeps } from "@/infra/catalog";
import { withUser, type JwtClaims, type Tx } from "@/infra/db/client";
import { createImportJobRepository } from "@/infra/db/import-job-repository";
import { createImportRepository } from "@/infra/db/import-repository";
import { createLibraryRepository } from "@/infra/db/library-repository";
import { measureImportAction } from "@/infra/observability/import-metrics";
import { recordFeatureUsageAs } from "../_early-access/feedback";
import { isRestrictionError } from "../_moderation/restriction-guard";

// Grava no servidor o que está na fila de um lote (#580), em nome da pessoa e
// sob o RLS dela.

// Com a espera de uma nova tentativa (65 s) e a última parte, ainda cabe no
// `maxDuration` de 300 s de quem chama.
export const IMPORT_RUN_BUDGET_MS = 180_000;

export function queueDeps(tx: Tx): QueueDeps {
  return {
    imports: createImportRepository(tx),
    library: createLibraryRepository(tx),
    jobs: createImportJobRepository(tx),
    now: () => new Date(),
  };
}

// Roda depois da resposta (`after`), dentro do `maxDuration` de quem chamou.
export function catalogForImport() {
  return createCatalogDeps((task) =>
    after(async () => {
      try {
        await task();
      } catch (error) {
        console.error("Falha ao atualizar o cache do catálogo:", error);
      }
    }),
  );
}

async function giveUp(claims: JwtClaims, batchId: string, code: string) {
  await withUser(claims, (tx) =>
    createImportJobRepository(tx).closeJob(claims.sub, batchId, "failed", code),
  );
  // Separado: com a conta restrita, o banco pode recusar a mudança no lote.
  await withUser(claims, (tx) =>
    createImportJobRepository(tx).failBatch(claims.sub, batchId),
  ).catch((error) => console.error("Falha ao marcar a importação:", error));
}

async function runStep(
  claims: JwtClaims,
  batchId: string,
): Promise<"next" | "done" | { code: string }> {
  const user = { id: claims.sub };
  const { batch, chunk } = await withUser(claims, async (tx) => ({
    batch: await createImportRepository(tx).lockBatch(user.id, batchId),
    chunk: await createImportJobRepository(tx).nextChunk(user.id, batchId),
  }));
  if (!batch) return { code: "BATCH_NOT_FOUND" };
  if (batch.status === "undone") return { code: "BATCH_UNDONE" };
  if (!chunk) {
    const done = await withUser(claims, (tx) =>
      completeImportJob(queueDeps(tx), user, batchId),
    );
    if (!done.ok) return { code: done.error.code };
    await recordFeatureUsageAs(claims, "importacao", "completed");
    return "done";
  }
  // A fila é escrita pela própria pessoa: confere de novo antes de usar.
  const entries = importEntriesSchema.safeParse(chunk.entries);
  if (!entries.success) return { code: "INVALID_INPUT" };
  const split = splitEntries(entries.data);
  if (!split.ok) return { code: split.error.code };
  return measureImportAction(claims, "apply", entries.data.length, async () => {
    const prepared = await prepareTargets(
      catalogForImport(),
      split.value.resolved,
      true,
    );
    // Catálogo fora do ar: tenta de novo mais tarde.
    if (!prepared.ok) throw new Error(prepared.error.code);
    const saved = await withUser(claims, (tx) =>
      commitImportChunk(queueDeps(tx), user, {
        batchId,
        position: chunk.position,
        items: entries.data.length,
        source: batch.source as ImportSource,
        fileFormat: batch.fileFormat,
        prepared: prepared.value.prepared,
        pending: [...split.value.pending, ...prepared.value.pending],
        skipped: split.value.skipped,
      }),
    );
    return saved.ok ? "next" : { code: saved.error.code };
  });
}

// `more`: acabou o tempo com partes na fila. `retry`: falhou e vale tentar de
// novo em instantes. `idle`: outra execução está com o lote, ou ele já terminou.
export async function runImportJob(
  userId: string,
  batchId: string,
  deadline: number,
): Promise<"done" | "more" | "retry" | "idle" | "failed"> {
  const claims: JwtClaims = { sub: userId, role: "authenticated" };
  const claimed = await withUser(claims, (tx) =>
    createImportJobRepository(tx).claim(
      userId,
      batchId,
      new Date(),
      new Date(Date.now() + IMPORT_LEASE_MS),
    ),
  );
  if (!claimed) return "idle";
  try {
    while (Date.now() < deadline) {
      const step = await runStep(claims, batchId);
      if (step === "done") return "done";
      if (step !== "next") {
        await giveUp(claims, batchId, step.code);
        return "failed";
      }
    }
  } catch (error) {
    console.error("Falha na importação em segundo plano:", error);
    if (isRestrictionError(error)) {
      await giveUp(claims, batchId, "ACCOUNT_RESTRICTED");
      return "failed";
    }
    Sentry.captureException(error);
    const attempts = await withUser(claims, (tx) =>
      createImportJobRepository(tx).release(
        userId,
        batchId,
        new Date(Date.now() + IMPORT_RETRY_DELAY_MS),
      ),
    );
    if (attempts < IMPORT_MAX_ATTEMPTS) return "retry";
    await giveUp(claims, batchId, "UNAVAILABLE");
    return "failed";
  }
  await withUser(claims, (tx) =>
    createImportJobRepository(tx).release(userId, batchId, null),
  );
  return "more";
}

// Acabou o tempo de uma execução: pede outra à rotina. Sem o segredo ou a URL
// do site (desenvolvimento e preview), a tela retoma quando for reaberta.
export async function continueElsewhere() {
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  const secret = process.env.CRON_SECRET;
  if (!site || !secret || process.env.VERCEL_ENV !== "production") return;
  try {
    await fetch(new URL("/api/cron/continuar-importacoes", site), {
      headers: { authorization: `Bearer ${secret}` },
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    console.error("Falha ao continuar a importação:", error);
  }
}

export async function driveImportJob(userId: string, batchId: string) {
  const result = await runImportJob(
    userId,
    batchId,
    Date.now() + IMPORT_RUN_BUDGET_MS,
  );
  if (result === "retry") await waitForRetry();
  if (result === "more" || result === "retry") await continueElsewhere();
}

export const waitForRetry = () =>
  new Promise<void>((r) => setTimeout(r, IMPORT_RETRY_DELAY_MS + 5_000));
