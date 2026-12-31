"use server";

import * as Sentry from "@sentry/nextjs";
import { revalidatePath } from "next/cache";
import {
  importApplyInputSchema,
  importFinishInputSchema,
  importItemsBatchSchema,
  importPreviewInputSchema,
  importResolveGroupInputSchema,
  importResolveInputSchema,
  importSearchInputSchema,
  importUndoInputSchema,
} from "@/contracts/import";
import {
  commitImport,
  confirmPendingGroup,
  seriesGroupOf,
  finishImport,
  pickCandidate,
  prepareTargets,
  previewImport,
  resolvedFromPending,
  splitEntries,
  undoImport,
  type ImportApplyResult,
  type ImportCounts,
  type ImportErrorCode,
} from "@/domain/import/apply";
import type { ImportConflicts } from "@/domain/import/plan";
import type { ImportPendingRow } from "@/domain/import/ports";
import {
  purgeExpiredUndo,
  toHistoryRow,
  type ImportHistoryRow,
} from "@/domain/import/undo";
import { matchImportItems, type MatchResult } from "@/domain/import/match";
import { fail, ok, type Result } from "@/domain/result";
import { createCatalogDeps } from "@/infra/catalog";
import { withUser } from "@/infra/db/client";
import { createImportRepository } from "@/infra/db/import-repository";
import { createLibraryRepository } from "@/infra/db/library-repository";
import { measureImportAction } from "@/infra/observability/import-metrics";
import { createRateLimiter } from "@/lib/rate-limit";
import { getCurrentUser } from "../_auth/session";
import { searchCatalog } from "../_catalog/gateway";
import { featureEnabled } from "../_early-access/feature";
import { recordFeatureUsage } from "../_early-access/feedback";
import {
  ACCOUNT_RESTRICTED,
  guardRestriction,
} from "../_moderation/restriction-guard";
import { catalogForImport } from "./process-job";
import { RATE_LIMITED_MESSAGE } from "@/contracts/rate-limit";

// Camada fina (ADR-004). Recebe um lote de itens já normalizados no navegador
// (o arquivo bruto nunca chega aqui), casa com o catálogo e devolve o
// resultado para a prévia. `matchImportBatch` não grava nada; a gravação (#223) vem mais abaixo. Funcionalidade
// em acesso antecipado (chave `importacao`).
const IMPORT_FEATURE_KEY = "importacao";

type ImportActionError =
  | "UNAUTHENTICATED"
  | "FEATURE_DISABLED"
  | "INVALID_INPUT"
  | "RATE_LIMITED"
  | "CATALOG_UNAVAILABLE";

// Cada lote faz até ~100 consultas ao TMDB: freio por pessoa (na memória da
// instância, como o de `loadMorePeople`).
const checkRate = createRateLimiter({
  limit: 20,
  windowMs: 60_000,
  maxKeys: 5000,
});

export async function matchImportBatch(
  input: unknown,
): Promise<Result<MatchResult[], ImportActionError>> {
  const user = await getCurrentUser();
  if (!user)
    return fail("UNAUTHENTICATED", "Sua sessão expirou. Entre de novo.");
  if (!(await featureEnabled(IMPORT_FEATURE_KEY))) {
    return fail("FEATURE_DISABLED", "Funcionalidade indisponível.");
  }
  const parsed = importItemsBatchSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Lote inválido.");
  if (!checkRate(user.id, Date.now()).allowed) {
    return fail("RATE_LIMITED", RATE_LIMITED_MESSAGE);
  }
  try {
    const { provider } = createCatalogDeps(() => {});
    return ok(
      await measureImportAction(user.claims, "match", parsed.data.length, () =>
        matchImportItems({ provider }, parsed.data),
      ),
    );
  } catch (error) {
    console.error("Falha ao casar a importação com o catálogo:", error);
    return fail(
      "CATALOG_UNAVAILABLE",
      "O catálogo está indisponível. Tente de novo em instantes.",
    );
  }
}

// ---------------------------------------------------------------------------
// Gravação (#223). O navegador manda os itens de volta com o resultado do
// casamento, em lotes. Nada é gravado antes de `applyImportBatch`; a prévia só
// lê. O catálogo é preparado fora da transação do usuário (rede do provedor).

type ImportWriteError =
  | ImportErrorCode
  | "UNAUTHENTICATED"
  | "FEATURE_DISABLED"
  | "RATE_LIMITED"
  | typeof ACCOUNT_RESTRICTED;

async function guard(): Promise<
  Result<
    NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>,
    ImportWriteError
  >
> {
  const user = await getCurrentUser();
  if (!user)
    return fail("UNAUTHENTICATED", "Sua sessão expirou. Entre de novo.");
  if (!(await featureEnabled(IMPORT_FEATURE_KEY))) {
    return fail("FEATURE_DISABLED", "Funcionalidade indisponível.");
  }
  return ok(user);
}

function importDeps(tx: Parameters<Parameters<typeof withUser>[1]>[0]) {
  return {
    imports: createImportRepository(tx),
    library: createLibraryRepository(tx),
    now: () => new Date(),
  };
}

// Cada revalidação faz o navegador atualizar a tela e pré-carregar os links
// de novo, e cada pedido passa pelo proxy. Na importação ela vale uma vez no
// fim: em `finishImportBatch` e, fora dele, em `syncImportViews`.
function revalidateLibrary() {
  revalidatePath("/titulo/[id]", "page");
  revalidatePath("/seguintes");
  revalidatePath("/biblioteca");
}

async function previewImportBatchRun(
  input: unknown,
): Promise<
  Result<ImportCounts & { conflicts: ImportConflicts }, ImportWriteError>
> {
  const g = await guard();
  if (!g.ok) return g;
  const user = g.value;
  const parsed = importPreviewInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Lote inválido.");
  if (!checkRate(user.id, Date.now()).allowed) {
    return fail("RATE_LIMITED", RATE_LIMITED_MESSAGE);
  }
  const split = splitEntries(parsed.data.entries);
  if (!split.ok) return split;
  const catalog = catalogForImport();
  const prepared = await prepareTargets(catalog, split.value.resolved, false);
  if (!prepared.ok) return prepared;
  const counts = await withUser(user.claims, (tx) =>
    previewImport(
      importDeps(tx),
      { id: user.id },
      prepared.value.prepared,
      split.value.pending.length,
      split.value.skipped,
    ),
  );
  return ok(counts);
}

async function applyImportBatchRun(
  input: unknown,
): Promise<Result<ImportApplyResult, ImportWriteError>> {
  const g = await guard();
  if (!g.ok) return g;
  const user = g.value;
  const parsed = importApplyInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Lote inválido.");
  if (!checkRate(user.id, Date.now()).allowed) {
    return fail("RATE_LIMITED", RATE_LIMITED_MESSAGE);
  }
  const split = splitEntries(parsed.data.entries);
  if (!split.ok) return split;
  const prepared = await prepareTargets(
    catalogForImport(),
    split.value.resolved,
    true,
  );
  if (!prepared.ok) return prepared;
  const result = await guardRestriction(user, () =>
    withUser(user.claims, (tx) =>
      commitImport(
        importDeps(tx),
        { id: user.id },
        {
          batchId: parsed.data.batchId,
          source: parsed.data.source,
          fileFormat: parsed.data.fileFormat,
          prepared: prepared.value.prepared,
          pending: [...split.value.pending, ...prepared.value.pending],
          skipped: split.value.skipped,
        },
      ),
    ),
  );
  if (result.ok && !parsed.data.batchId) {
    await recordFeatureUsage(IMPORT_FEATURE_KEY, "activated");
  }
  return result;
}

function entryCount(input: unknown): number {
  const entries = (input as { entries?: unknown } | null)?.entries;
  return Array.isArray(entries) ? entries.length : 0;
}

export async function previewImportBatch(
  input: unknown,
): ReturnType<typeof previewImportBatchRun> {
  const user = await getCurrentUser();
  return measureImportAction(
    user?.claims ?? null,
    "preview",
    entryCount(input),
    () => previewImportBatchRun(input),
  );
}

export async function applyImportBatch(
  input: unknown,
): ReturnType<typeof applyImportBatchRun> {
  const user = await getCurrentUser();
  return measureImportAction(
    user?.claims ?? null,
    "apply",
    entryCount(input),
    () => applyImportBatchRun(input),
  );
}

export async function finishImportBatch(
  input: unknown,
): Promise<Result<{ batchId: string }, ImportWriteError>> {
  const g = await guard();
  if (!g.ok) return g;
  const parsed = importFinishInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Importação inválida.");
  const user = g.value;
  const result = await guardRestriction(user, () =>
    withUser(user.claims, (tx) =>
      finishImport(importDeps(tx), { id: user.id }, parsed.data.batchId),
    ),
  );
  if (result.ok) {
    await recordFeatureUsage(IMPORT_FEATURE_KEY, "completed");
    revalidateLibrary();
  }
  return result;
}

// Para o que não passa por `finishImportBatch`: importação cancelada ou
// interrompida e saída da fila de pendências.
export async function syncImportViews(): Promise<
  Result<null, ImportWriteError>
> {
  const g = await guard();
  if (!g.ok) return g;
  revalidateLibrary();
  return ok(null);
}

export async function undoImportBatch(
  input: unknown,
): Promise<Result<{ removed: number }, ImportWriteError>> {
  const g = await guard();
  if (!g.ok) return g;
  const parsed = importUndoInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Importação inválida.");
  const user = g.value;
  const result = await guardRestriction(user, () =>
    withUser(user.claims, (tx) =>
      undoImport(importDeps(tx), { id: user.id }, parsed.data.batchId),
    ),
  );
  if (result.ok) {
    await recordFeatureUsage(IMPORT_FEATURE_KEY, "undone");
    revalidateLibrary();
  }
  return result;
}

// Leitura para a tela: histórico de lotes e a fila de pendências de um lote.
// Abrir o histórico também apaga o material de desfazer já vencido (#644).
export async function listImportBatches(): Promise<
  Result<ImportHistoryRow[], ImportWriteError>
> {
  const g = await guard();
  if (!g.ok) return g;
  const user = g.value;
  const now = new Date();
  // Em transação própria: falha na limpeza não esconde o histórico.
  try {
    await withUser(user.claims, (tx) =>
      purgeExpiredUndo(createImportRepository(tx), user.id, now),
    );
  } catch (error) {
    console.error("Falha na limpeza do desfazer da importação:", error);
    Sentry.captureException(error);
  }
  const batches = await withUser(user.claims, (tx) =>
    createImportRepository(tx).listBatches(user.id, 50),
  );
  return ok(batches.map((b) => toHistoryRow(b, now)));
}

export async function listImportPendingBatchIds(): Promise<
  Result<string[], ImportWriteError>
> {
  const g = await guard();
  if (!g.ok) return g;
  const user = g.value;
  return ok(
    await withUser(user.claims, (tx) =>
      createImportRepository(tx).listPendingBatchIds(user.id),
    ),
  );
}

export async function listImportPending(
  batchId: unknown,
): Promise<Result<ImportPendingRow[], ImportWriteError>> {
  const g = await guard();
  if (!g.ok) return g;
  const id = importUndoInputSchema.safeParse({ batchId });
  if (!id.success) return fail("INVALID_INPUT", "Importação inválida.");
  const user = g.value;
  return ok(
    await withUser(user.claims, (tx) =>
      createImportRepository(tx).listPending(
        user.id,
        id.data.batchId,
        "pending",
      ),
    ),
  );
}

// Confirmar (grava o item com o candidato escolhido) ou ignorar uma pendência.
export async function resolveImportPending(
  input: unknown,
): Promise<Result<{ resolved: "confirmed" | "ignored" }, ImportWriteError>> {
  const g = await guard();
  if (!g.ok) return g;
  const user = g.value;
  const parsed = importResolveInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Pendência inválida.");
  if (!checkRate(user.id, Date.now()).allowed) {
    return fail("RATE_LIMITED", RATE_LIMITED_MESSAGE);
  }
  const { id, action, ref } = parsed.data;

  // Lê a pendência fora da escrita só para saber o que buscar no catálogo.
  const row = await withUser(user.claims, (tx) =>
    createImportRepository(tx).findPending(user.id, id),
  );
  if (!row) return fail("PENDING_NOT_FOUND", "Pendência não encontrada.");
  if (row.resolution !== "pending") {
    return fail("PENDING_RESOLVED", "Esta pendência já foi resolvida.");
  }

  if (action === "ignore") {
    return guardRestriction(user, async () => {
      await withUser(user.claims, async (tx) => {
        const imports = createImportRepository(tx);
        const fresh = await imports.findPending(user.id, id);
        if (fresh?.resolution !== "pending") return;
        await imports.setPendingResolution(user.id, id, "ignored");
        await imports.addBatchCounts(user.id, row.batchId, {
          imported: 0,
          merged: 0,
          ignored: 1,
          unmatched: -1,
        });
      });
      return ok({ resolved: "ignored" as const });
    });
  }

  const chosen = pickCandidate(row, ref, action === "confirm_other");
  if (!chosen) {
    return fail("NO_CANDIDATE", "Escolha um título da lista.");
  }
  const prepared = await prepareTargets(
    catalogForImport(),
    [resolvedFromPending(row, chosen)],
    true,
  );
  if (!prepared.ok) return prepared;
  if (prepared.value.pending.length > 0) {
    return fail("NOT_FOUND", "O catálogo não conhece esse título.");
  }
  const result = await guardRestriction(user, () =>
    withUser(user.claims, async (tx) => {
      const deps = importDeps(tx);
      const fresh = await deps.imports.findPending(user.id, id);
      if (fresh?.resolution !== "pending") {
        return fail(
          "PENDING_RESOLVED" as const,
          "Esta pendência já foi resolvida.",
        );
      }
      const batch = await deps.imports.lockBatch(user.id, row.batchId);
      if (!batch)
        return fail("BATCH_NOT_FOUND" as const, "Importação não encontrada.");
      const committed = await commitImport(
        deps,
        { id: user.id },
        {
          batchId: row.batchId,
          source: batch.source as "tvtime" | "letterboxd",
          fileFormat: batch.fileFormat,
          prepared: prepared.value.prepared,
          pending: [],
          skipped: 0,
          recordPending: false,
        },
      );
      if (!committed.ok) return committed;
      await deps.imports.setPendingResolution(user.id, id, "confirmed");
      await deps.imports.addBatchCounts(user.id, row.batchId, {
        imported: 0,
        merged: 0,
        ignored: 0,
        unmatched: -1,
      });
      return ok({ resolved: "confirmed" as const });
    }),
  );
  return result;
}

export type ImportSearchResult = {
  ref: { mediaType: "movie" | "tv"; externalId: string };
  title: string;
  originalTitle: string | null;
  posterPath: string | null;
  releaseDate: string | null;
};

const SEARCH_RESULTS_MAX = 8;

// Busca no catálogo para escolher outro título numa pendência (#574). Só lê:
// nada é gravado. O tipo (filme/série) vem da pendência e ela precisa ser do
// usuário e estar aberta.
export async function searchImportCatalog(
  input: unknown,
): Promise<
  Result<ImportSearchResult[], ImportWriteError | "CATALOG_UNAVAILABLE">
> {
  const g = await guard();
  if (!g.ok) return g;
  const user = g.value;
  const parsed = importSearchInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Busca inválida.");
  if (!checkRate(user.id, Date.now()).allowed) {
    return fail("RATE_LIMITED", RATE_LIMITED_MESSAGE);
  }
  const row = await withUser(user.claims, (tx) =>
    createImportRepository(tx).findPending(user.id, parsed.data.id),
  );
  if (!row) return fail("PENDING_NOT_FOUND", "Pendência não encontrada.");
  if (row.resolution !== "pending") {
    return fail("PENDING_RESOLVED", "Esta pendência já foi resolvida.");
  }
  // Pelo caso de uso da busca do catálogo: query normalizada, cache e erros do
  // provedor tratados num lugar só.
  const found = await searchCatalog({
    query: parsed.data.query,
    page: 1,
    mediaType: row.kind === "movie" ? "movie" : "tv",
  });
  if (!found.ok) {
    if (found.error.code === "INVALID_INPUT") {
      return fail("INVALID_INPUT", "Busca inválida.");
    }
    return fail(
      "CATALOG_UNAVAILABLE",
      "O catálogo está indisponível. Tente de novo em instantes.",
    );
  }
  return ok(
    found.value.items.slice(0, SEARCH_RESULTS_MAX).map((i) => ({
      ref: i.ref,
      title: i.title,
      originalTitle: i.originalTitle,
      posterPath: i.posterPath,
      releaseDate: i.releaseDate,
    })),
  );
}

// Confirmar ou ignorar de uma vez tudo o que está pendente da mesma série do
// arquivo (as séries que o catálogo não achou). O título é um dos sugeridos ou
// vem da busca.
export async function resolveImportPendingGroup(
  input: unknown,
): Promise<
  Result<
    { resolved: "confirmed" | "ignored"; count: number; ignored: number },
    ImportWriteError
  >
> {
  const g = await guard();
  if (!g.ok) return g;
  const user = g.value;
  const parsed = importResolveGroupInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Pendência inválida.");
  if (!checkRate(user.id, Date.now()).allowed) {
    return fail("RATE_LIMITED", RATE_LIMITED_MESSAGE);
  }
  const { id, action, ref } = parsed.data;
  const found = await withUser(user.claims, async (tx) => {
    const imports = createImportRepository(tx);
    const row = await imports.findPending(user.id, id);
    if (!row) return null;
    const open = await imports.listPending(user.id, row.batchId, "pending");
    return { row, group: seriesGroupOf(row, open) };
  });
  if (!found) return fail("PENDING_NOT_FOUND", "Pendência não encontrada.");
  const { row, group } = found;
  if (row.resolution !== "pending") {
    return fail("PENDING_RESOLVED", "Esta pendência já foi resolvida.");
  }

  if (action === "ignore") {
    return guardRestriction(user, async () => {
      const done = await withUser(user.claims, async (tx) => {
        const imports = createImportRepository(tx);
        // Relê dentro da transação: clique duplo ou duas abas não contam duas vezes.
        if (!(await imports.lockBatch(user.id, row.batchId))) return false;
        const open = await imports.listPending(user.id, row.batchId, "pending");
        const openIds = new Set(open.map((p) => p.id));
        if (group.some((p) => !openIds.has(p.id))) return false;
        for (const p of group) {
          await imports.setPendingResolution(user.id, p.id, "ignored");
        }
        await imports.addBatchCounts(user.id, row.batchId, {
          imported: 0,
          merged: 0,
          ignored: group.length,
          unmatched: -group.length,
        });
        return true;
      });
      if (!done) {
        return fail("PENDING_RESOLVED", "Esta pendência já foi resolvida.");
      }
      return ok({
        resolved: "ignored" as const,
        count: group.length,
        ignored: group.length,
      });
    });
  }

  const chosen = pickCandidate(row, ref, true);
  if (!chosen) {
    return fail("NO_CANDIDATE", "Escolha um dos títulos sugeridos.");
  }
  const prepared = await prepareTargets(
    catalogForImport(),
    group.map((p) => resolvedFromPending(p, chosen)),
    true,
  );
  if (!prepared.ok) return prepared;
  if (prepared.value.pending.length > 0) {
    return fail("NOT_FOUND", "O catálogo não conhece esse título.");
  }
  const result = await guardRestriction(user, () =>
    withUser(user.claims, async (tx) => {
      const deps = importDeps(tx);
      const imports = deps.imports;
      // Relê dentro da transação: só vale o que ainda está aberto.
      const batch = await imports.lockBatch(user.id, row.batchId);
      if (!batch)
        return fail("BATCH_NOT_FOUND" as const, "Importação não encontrada.");
      const open = await imports.listPending(user.id, row.batchId, "pending");
      const openIds = new Set(open.map((p) => p.id));
      if (group.some((p) => !openIds.has(p.id))) {
        return fail(
          "PENDING_RESOLVED" as const,
          "Esta pendência já foi resolvida.",
        );
      }
      return confirmPendingGroup(
        deps,
        { id: user.id },
        {
          batch,
          rows: group,
          prepared: prepared.value.prepared,
        },
      );
    }),
  );
  if (!result.ok) return result;
  return ok({
    resolved: "confirmed",
    count: result.value.confirmed,
    ignored: result.value.ignored,
  });
}
