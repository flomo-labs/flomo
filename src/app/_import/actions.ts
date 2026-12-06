"use server";

import { importItemsBatchSchema } from "@/contracts/import";
import { matchImportItems, type MatchResult } from "@/domain/import/match";
import { fail, ok, type Result } from "@/domain/result";
import { createCatalogDeps } from "@/infra/catalog";
import { createRateLimiter } from "@/lib/rate-limit";
import { getCurrentUser } from "../_auth/session";
import { featureEnabled } from "../_early-access/feature";

// Camada fina (ADR-004). Recebe um lote de itens já normalizados no navegador
// (o arquivo bruto nunca chega aqui), casa com o catálogo e devolve o
// resultado para a prévia. Não grava nada: gravar é da #223. Funcionalidade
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
    return fail(
      "RATE_LIMITED",
      "Muitas requisições. Tente de novo em instantes.",
    );
  }
  try {
    const { provider } = createCatalogDeps(() => {});
    return ok(await matchImportItems({ provider }, parsed.data));
  } catch (error) {
    console.error("Falha ao casar a importação com o catálogo:", error);
    return fail(
      "CATALOG_UNAVAILABLE",
      "O catálogo está indisponível. Tente de novo em instantes.",
    );
  }
}
