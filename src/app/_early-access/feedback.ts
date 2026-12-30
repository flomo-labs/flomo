import "server-only";
import { cache } from "react";
import * as Sentry from "@sentry/nextjs";
import type { UsageEvent } from "@/contracts/feature-feedback";
import { listFeatures } from "@/domain/early-access/early-access";
import { getFeedbackReport, recordUsage } from "@/domain/early-access/feedback";
import type { FeedbackDeps } from "@/domain/early-access/feedback-ports";
import { type JwtClaims, type Tx, withUser } from "@/infra/db/client";
import { createEarlyAccessRepository } from "@/infra/db/early-access-repository";
import { createFeatureFeedbackRepository } from "@/infra/db/feature-feedback-repository";
import { getCurrentUser, type CurrentUser } from "../_auth/session";
import { safeError } from "./safe-error";

const deps = (tx: Tx): FeedbackDeps => ({
  earlyAccess: createEarlyAccessRepository(tx),
  feedback: createFeatureFeedbackRepository(tx),
});

// Sinal de uso, chamado pelas ações e páginas da própria funcionalidade. Não é
// uma Server Action, para o navegador não gravar evento. Uma falha aqui nunca
// interrompe a ação principal.
export async function recordFeatureUsage(
  featureKey: string,
  event: UsageEvent,
): Promise<void> {
  const user = await getCurrentUser();
  if (user) await recordFeatureUsageAs(user.claims, featureKey, event);
}

// O mesmo para o que roda sem sessão do navegador (fila em segundo plano).
export async function recordFeatureUsageAs(
  claims: JwtClaims,
  featureKey: string,
  event: UsageEvent,
): Promise<void> {
  try {
    await withUser(claims, (tx) =>
      recordUsage(deps(tx), { id: claims.sub }, featureKey, event),
    );
  } catch (error) {
    Sentry.captureException(safeError("feature usage", error));
  }
}

// O que está em teste para a pessoa. Sem a função no banco (deploy antes da
// migration) ou com falha, nada: cartão e botão só somem.
export const loadFeaturesInTest = cache(async (user: CurrentUser) => {
  try {
    return await withUser(user.claims, (tx) =>
      createFeatureFeedbackRepository(tx).featuresInTest(),
    );
  } catch (error) {
    Sentry.captureException(safeError("features in test", error));
    return [];
  }
});

// Já respondeu sobre esta funcionalidade? Na dúvida, não pergunta.
export async function hasAnswer(
  user: CurrentUser,
  featureKey: string,
): Promise<boolean> {
  try {
    return await withUser(user.claims, (tx) =>
      createFeatureFeedbackRepository(tx).hasAnswer(user.id, featureKey),
    );
  } catch (error) {
    Sentry.captureException(safeError("feature feedback card", error));
    return true;
  }
}

// Tela de /admin/feedback: as funcionalidades e o resumo e as respostas da
// escolhida (a primeira, sem escolha). `null` para quem não administra.
export async function loadFeedbackAdmin(user: CurrentUser, wanted?: string) {
  return withUser(user.claims, async (tx) => {
    const list = await listFeatures(deps(tx));
    if (!list.ok) return null;
    const features = list.value.features.map(({ key, name }) => ({
      key,
      name,
    }));
    const selected =
      features.find((f) => f.key === wanted)?.key ?? features[0]?.key;
    if (!selected) return { features, selected: null, report: null };
    const report = await getFeedbackReport(deps(tx), selected);
    if (!report.ok) return null;
    return { features, selected, report: report.value };
  });
}
