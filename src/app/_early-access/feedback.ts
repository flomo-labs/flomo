import "server-only";
import * as Sentry from "@sentry/nextjs";
import type { UsageEvent } from "@/contracts/feature-feedback";
import { getFeedbackReport, recordUsage } from "@/domain/early-access/feedback";
import type { FeedbackDeps } from "@/domain/early-access/feedback-ports";
import { type Tx, withUser } from "@/infra/db/client";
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
  try {
    const user = await getCurrentUser();
    if (!user) return;
    await withUser(user.claims, (tx) =>
      recordUsage(deps(tx), user, featureKey, event),
    );
  } catch (error) {
    Sentry.captureException(safeError("feature usage", error));
  }
}

// Já respondeu o cartão desta funcionalidade?
export async function hasCardAnswer(
  user: CurrentUser,
  featureKey: string,
): Promise<boolean> {
  return withUser(user.claims, (tx) =>
    createFeatureFeedbackRepository(tx).hasCardAnswer(user.id, featureKey),
  );
}

// Resumo e respostas para /admin; `null` para quem não administra.
export async function loadFeedbackReport(
  user: CurrentUser,
  featureKey: string,
) {
  return withUser(user.claims, async (tx) => {
    const report = await getFeedbackReport(deps(tx), featureKey);
    return report.ok ? report.value : null;
  });
}
