// Quando o Rewatch fica no ar: de dezembro até 10 de janeiro. Em janeiro ele
// ainda mostra o ano que terminou. Fora disso, `null`.
export const SEASON_FIRST_DAY = "12-10";
export const SEASON_LAST_DAY = "01-10";

export function recapSeasonYear(today: string): number | null {
  const year = Number(today.slice(0, 4));
  const day = today.slice(5);
  if (day >= SEASON_FIRST_DAY) return year;
  if (day <= SEASON_LAST_DAY) return year - 1;
  return null;
}
