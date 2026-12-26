import { notFound } from "next/navigation";
import { requireUser } from "@/app/_auth/session";
import { recapSeasonYear, SEASON_LAST_DAY } from "@/domain/recap/season";
import { todayInSaoPaulo } from "@/domain/stats/window";

// A temporada de hoje, ou `null` fora dela. `lastDay` é o último dia no ar
// ("2027-01-10"). Só chamar depois de ler a sessão (a data é de cada pedido).
export function currentRewatchSeason() {
  const year = recapSeasonYear(todayInSaoPaulo(new Date()));
  if (year === null) return null;
  return { year, lastDay: `${year + 1}-${SEASON_LAST_DAY}` };
}

// Entrada comum das telas do Rewatch: exige login e só existe na temporada.
export async function requireRewatchSeason(path: string) {
  const user = await requireUser(path);
  const season = currentRewatchSeason();
  if (!season) notFound();
  return { user, ...season };
}
