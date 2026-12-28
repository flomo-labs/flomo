"use server";

import {
  compareRating,
  type CompareErrorCode,
  type ComparisonStep,
} from "@/domain/rating/compare";
import { fail, type Result } from "@/domain/result";
import { withUser } from "@/infra/db/client";
import { createLibraryRepository } from "@/infra/db/library-repository";
import { createRatingComparisonRepository } from "@/infra/db/rating-comparison-repository";
import { getCurrentUser } from "../_auth/session";
import {
  ACCOUNT_RESTRICTED,
  guardRestriction,
} from "../_moderation/restriction-guard";

// Camada fina (ADR-004): um passo do "Não sei que nota dar". A nota sugerida só
// é salva pela ação `rateItem`, com a confirmação da pessoa.
export async function compareItemRating(
  input: unknown,
): Promise<
  Result<
    ComparisonStep,
    CompareErrorCode | "UNAUTHENTICATED" | typeof ACCOUNT_RESTRICTED
  >
> {
  const user = await getCurrentUser();
  if (!user) {
    return fail("UNAUTHENTICATED", "Sua sessão expirou. Entre de novo.");
  }
  return guardRestriction(user, () =>
    withUser(user.claims, (tx) =>
      compareRating(
        {
          comparisons: createRatingComparisonRepository(tx),
          library: createLibraryRepository(tx),
        },
        { id: user.id },
        input,
      ),
    ),
  );
}
