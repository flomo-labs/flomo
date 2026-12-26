import type { CurrentUser } from "@/app/_auth/session";
import { getYearRecap, type YearRecap } from "@/domain/recap/get-year-recap";
import { withUser } from "@/infra/db/client";
import { recordRewatchTeam } from "@/infra/db/rewatch-team-repository";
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

// O resumo para as telas do Rewatch: quem as abre tem o time do ano guardado
// para as medalhas do perfil (#1043). Chamar só dentro da temporada. A imagem
// de compartilhar não conta como abrir.
export async function openSeasonRecap(
  user: CurrentUser,
  year: number,
): Promise<YearRecap | null> {
  const recap = await loadYearRecap(user, year);
  // Leitura com falha não apaga o time já guardado.
  if (!recap) return recap;
  try {
    await withUser(user.claims, (tx) =>
      recordRewatchTeam(tx, recap.year, recap.profile?.id ?? null),
    );
  } catch (error) {
    console.error("Falha ao guardar o time do Rewatch:", error);
  }
  return recap;
}
