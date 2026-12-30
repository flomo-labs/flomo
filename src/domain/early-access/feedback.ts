import { featureKeySchema } from "@/contracts/early-access";
import {
  submitFeedbackInputSchema,
  usageEventSchema,
} from "@/contracts/feature-feedback";
import { fail, ok, type Result } from "../result";
import type { AuthenticatedUser } from "../user";
import { isFeatureEnabled } from "./early-access";
import type {
  FeedbackAnswer,
  FeedbackDeps,
  FeedbackSummary,
} from "./feedback-ports";

// Feedback e sinais de uso (#645). A decisão de quem grava e de quem lê é do
// banco (RLS e funções); aqui se valida a entrada e se traduz o resultado.

export type FeedbackErrorCode =
  "INVALID_INPUT" | "FORBIDDEN" | "NOT_ENABLED" | "ALREADY_ANSWERED";

export async function submitFeedback(
  deps: FeedbackDeps,
  user: AuthenticatedUser,
  input: unknown,
): Promise<
  Result<
    Record<string, never>,
    "INVALID_INPUT" | "NOT_ENABLED" | "ALREADY_ANSWERED"
  >
> {
  const parsed = submitFeedbackInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Resposta inválida.");
  if (!(await isFeatureEnabled(deps, user, parsed.data.featureKey))) {
    return fail("NOT_ENABLED", "Esta funcionalidade não está disponível.");
  }
  if ((await deps.feedback.add(user.id, parsed.data)) === "already_answered") {
    return fail("ALREADY_ANSWERED", "Você já respondeu.");
  }
  return ok({});
}

// Sinal de uso, gravado pelo servidor junto das ações da funcionalidade. Só
// enquanto ela está em teste para a pessoa: liberada para todos, não grava.
export async function recordUsage(
  deps: FeedbackDeps,
  user: AuthenticatedUser,
  featureKey: string,
  event: unknown,
): Promise<void> {
  const parsed = usageEventSchema.safeParse(event);
  if (!parsed.success) return;
  const inTest = await deps.feedback.featuresInTest();
  if (!inTest.some((f) => f.key === featureKey)) return;
  await deps.feedback.addEvent(user.id, featureKey, parsed.data);
}

// O que a tela de administração mostra de uma funcionalidade.
export async function getFeedbackReport(
  deps: FeedbackDeps,
  featureKey: string,
): Promise<
  Result<
    { summary: FeedbackSummary; answers: FeedbackAnswer[] },
    "INVALID_INPUT" | "FORBIDDEN"
  >
> {
  if (!(await deps.earlyAccess.isAdmin())) {
    return fail("FORBIDDEN", "Só quem administra pode fazer isto.");
  }
  if (!featureKeySchema.safeParse(featureKey).success) {
    return fail("INVALID_INPUT", "Funcionalidade inválida.");
  }
  const summary = await deps.feedback.summary(featureKey);
  const answers = await deps.feedback.list(featureKey);
  return ok({ summary, answers });
}
