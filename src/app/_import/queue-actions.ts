"use server";

import { after } from "next/server";
import {
  importFinishInputSchema,
  importQueueChunkSchema,
  importQueueStartSchema,
} from "@/contracts/import";
import {
  addImportChunk,
  cancelImportJob,
  sealImportJob,
  startImportJob,
  type QueueErrorCode,
} from "@/domain/import/queue";
import { fail, ok, type Result } from "@/domain/result";
import { withUser } from "@/infra/db/client";
import { isQueueMissing } from "@/infra/db/import-job-repository";
import { createRateLimiter } from "@/lib/rate-limit";
import type { ImportJobView } from "@/lib/import/job-view";
import { getCurrentUser, type CurrentUser } from "../_auth/session";
import { featureEnabled } from "../_early-access/feature";
import { recordFeatureUsage } from "../_early-access/feedback";
import {
  ACCOUNT_RESTRICTED,
  guardRestriction,
} from "../_moderation/restriction-guard";
import { loadImportJob } from "./job-query";
import { driveImportJob, queueDeps } from "./process-job";
import { RATE_LIMITED_MESSAGE } from "@/contracts/rate-limit";

// Camada fina (ADR-004) da importação em segundo plano (#580): o navegador só
// envia os itens já casados e o servidor grava depois da resposta.

type QueueActionError =
  | QueueErrorCode
  | "UNAUTHENTICATED"
  | "FEATURE_DISABLED"
  | "RATE_LIMITED"
  | "QUEUE_UNAVAILABLE"
  | typeof ACCOUNT_RESTRICTED;

// O envio das partes não consulta o catálogo, então o teto é bem maior que o
// das chamadas de casamento.
const checkRate = createRateLimiter({
  limit: 300,
  windowMs: 60_000,
  maxKeys: 5000,
});

function isUniqueViolation(error: unknown): boolean {
  const cause = (error as { cause?: { code?: unknown } } | null)?.cause;
  return cause?.code === "23505";
}

async function guarded<T>(
  run: (user: CurrentUser) => Promise<Result<T, QueueActionError>>,
): Promise<Result<T, QueueActionError>> {
  const user = await getCurrentUser();
  if (!user)
    return fail("UNAUTHENTICATED", "Sua sessão expirou. Entre de novo.");
  if (!(await featureEnabled("importacao"))) {
    return fail("FEATURE_DISABLED", "Funcionalidade indisponível.");
  }
  if (!checkRate(user.id, Date.now()).allowed) {
    return fail("RATE_LIMITED", RATE_LIMITED_MESSAGE);
  }
  try {
    return (await guardRestriction(user, () => run(user))) as Result<
      T,
      QueueActionError
    >;
  } catch (error) {
    // Migration ainda não aplicada: a tela grava como antes, aberta.
    if (isQueueMissing(error)) {
      return fail("QUEUE_UNAVAILABLE", "Fila indisponível.");
    }
    // Dois envios ao mesmo tempo: o índice único deixa só um.
    if (isUniqueViolation(error)) {
      return fail(
        "IMPORT_IN_PROGRESS",
        "Já existe uma importação em andamento. Espere ela terminar.",
      );
    }
    throw error;
  }
}

export async function startImportQueue(input: unknown) {
  return guarded<{ batchId: string }>(async (user) => {
    const parsed = importQueueStartSchema.safeParse(input);
    if (!parsed.success) return fail("INVALID_INPUT", "Importação inválida.");
    const started = await withUser(user.claims, (tx) =>
      startImportJob(queueDeps(tx), { id: user.id }, parsed.data),
    );
    if (started.ok) await recordFeatureUsage("importacao", "activated");
    return started;
  });
}

export async function addImportQueueChunk(input: unknown) {
  return guarded<null>(async (user) => {
    const parsed = importQueueChunkSchema.safeParse(input);
    if (!parsed.success) return fail("INVALID_INPUT", "Lote inválido.");
    return withUser(user.claims, (tx) =>
      addImportChunk(queueDeps(tx), { id: user.id }, parsed.data),
    );
  });
}

export async function sealImportQueue(input: unknown) {
  return guarded<{ batchId: string }>(async (user) => {
    const parsed = importFinishInputSchema.safeParse(input);
    if (!parsed.success) return fail("INVALID_INPUT", "Importação inválida.");
    const sealed = await withUser(user.claims, (tx) =>
      sealImportJob(queueDeps(tx), { id: user.id }, parsed.data.batchId),
    );
    if (sealed.ok) {
      after(() => driveImportJob(user.id, sealed.value.batchId));
    }
    return sealed;
  });
}

export async function cancelImportQueue(input: unknown) {
  return guarded<null>(async (user) => {
    const parsed = importFinishInputSchema.safeParse(input);
    if (!parsed.success) return fail("INVALID_INPUT", "Importação inválida.");
    return withUser(user.claims, (tx) =>
      cancelImportJob(queueDeps(tx), { id: user.id }, parsed.data.batchId),
    );
  });
}

// Andamento para a tela. Envio parado (a execução anterior caiu) é retomado.
export async function getImportJob(): Promise<
  Result<ImportJobView | null, QueueActionError>
> {
  const user = await getCurrentUser();
  if (!user)
    return fail("UNAUTHENTICATED", "Sua sessão expirou. Entre de novo.");
  if (!(await featureEnabled("importacao"))) {
    return fail("FEATURE_DISABLED", "Funcionalidade indisponível.");
  }
  return ok(await loadImportJob(user));
}
