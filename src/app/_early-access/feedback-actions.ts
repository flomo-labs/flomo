"use server";

import * as Sentry from "@sentry/nextjs";
import {
  submitFeedback as submitFeedbackUseCase,
  type FeedbackErrorCode,
} from "@/domain/early-access/feedback";
import { fail, type Result } from "@/domain/result";
import { withUser } from "@/infra/db/client";
import { createEarlyAccessRepository } from "@/infra/db/early-access-repository";
import { createFeatureFeedbackRepository } from "@/infra/db/feature-feedback-repository";
import { createRateLimiter } from "@/lib/rate-limit";
import { getCurrentUser } from "../_auth/session";
import {
  ACCOUNT_RESTRICTED,
  guardRestriction,
} from "../_moderation/restriction-guard";
import { safeError } from "./safe-error";
import { RATE_LIMITED_MESSAGE } from "@/contracts/rate-limit";

// O botão não tem limite de respostas no banco: freio por pessoa, na memória da
// instância.
const checkRate = createRateLimiter({
  limit: 5,
  windowMs: 60_000,
  maxKeys: 5000,
});

export async function submitFeedback(
  input: unknown,
): Promise<
  Result<
    Record<string, never>,
    | FeedbackErrorCode
    | "UNAUTHENTICATED"
    | "RATE_LIMITED"
    | "FAILED"
    | typeof ACCOUNT_RESTRICTED
  >
> {
  const user = await getCurrentUser();
  if (!user) {
    return fail("UNAUTHENTICATED", "Sua sessão expirou. Entre de novo.");
  }
  if (!checkRate(user.id, Date.now()).allowed) {
    return fail("RATE_LIMITED", RATE_LIMITED_MESSAGE);
  }
  try {
    return await guardRestriction(user, () =>
      withUser(user.claims, (tx) =>
        submitFeedbackUseCase(
          {
            earlyAccess: createEarlyAccessRepository(tx),
            feedback: createFeatureFeedbackRepository(tx),
          },
          user,
          input,
        ),
      ),
    );
  } catch (error) {
    Sentry.captureException(safeError("feature feedback", error));
    return fail("FAILED", "Não foi possível enviar. Tente de novo.");
  }
}
