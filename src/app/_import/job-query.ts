import "server-only";
import { after } from "next/server";
import { withUser } from "@/infra/db/client";
import {
  createImportJobRepository,
  isQueueMissing,
} from "@/infra/db/import-job-repository";
import { createImportRepository } from "@/infra/db/import-repository";
import type { ImportJobView } from "@/lib/import/job-view";
import type { CurrentUser } from "../_auth/session";
import { driveImportJob } from "./process-job";

// O envio mais recente da pessoa, com as contagens do lote. Na fila e sem
// ninguém gravando, é retomado depois da resposta.
export async function loadImportJob(
  user: CurrentUser,
): Promise<ImportJobView | null> {
  try {
    const found = await withUser(user.claims, async (tx) => {
      const job = await createImportJobRepository(tx).latestJob(user.id);
      if (!job) return null;
      const batches = await createImportRepository(tx).listBatches(user.id, 50);
      const batch = batches.find((b) => b.id === job.batchId);
      return batch ? { job, batch } : null;
    });
    if (!found) return null;
    const { job, batch } = found;
    const stalled =
      job.status === "queued" &&
      (!job.leaseUntil || job.leaseUntil.getTime() < Date.now());
    if (stalled) after(() => driveImportJob(user.id, job.batchId));
    return {
      batchId: job.batchId,
      status: job.status,
      total: job.totalItems,
      done: job.doneItems,
      errorCode: job.errorCode,
      source: batch.source,
      counts: {
        imported: batch.importedCount,
        merged: batch.mergedCount,
        ignored: batch.ignoredCount,
        unmatched: batch.unmatchedCount,
      },
    };
  } catch (error) {
    if (isQueueMissing(error)) return null;
    throw error;
  }
}
