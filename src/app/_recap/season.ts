import { notFound } from "next/navigation";
import { requireUser } from "@/app/_auth/session";
import { recapSeasonYear, SEASON_LAST_DAY } from "@/domain/recap/season";
import { todayInSaoPaulo } from "@/domain/stats/window";

// Entrada comum das telas do Rewatch: exige login e só existe na temporada.
// `lastDay` é o último dia no ar ("2027-01-10").
export async function requireRewatchSeason(path: string) {
  const user = await requireUser(path);
  const year = recapSeasonYear(todayInSaoPaulo(new Date()));
  if (year === null) notFound();
  return { user, year, lastDay: `${year + 1}-${SEASON_LAST_DAY}` };
}
