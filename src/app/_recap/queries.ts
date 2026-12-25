import type { CurrentUser } from "@/app/_auth/session";
import { getYearRecap, type YearRecap } from "@/domain/recap/get-year-recap";
import { withUser } from "@/infra/db/client";
import { createYearRecapRepository } from "@/infra/db/year-recap-repository";

// Resumo do ano do próprio usuário (#459); `null` quando a leitura falha.
export async function loadYearRecap(
  user: CurrentUser,
  year?: number,
): Promise<YearRecap | null> {
  try {
    return await withUser(user.claims, (tx) =>
      getYearRecap(createYearRecapRepository(tx), { year }),
    );
  } catch (error) {
    console.error("Falha ao carregar o resumo do ano:", error);
    return null;
  }
}
