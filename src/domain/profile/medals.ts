import { VIEWER_PROFILES, type ViewerProfileId } from "../recap/profile";
import { SEASON_LAST_DAY } from "../recap/season";
import { todayInSaoPaulo } from "../stats/window";

// Medalhas do perfil (#1030). A "Rewatch 2026" é de toda conta criada até
// 31/12/2026 (horário de Brasília), tenha assistido ou não. A do
// time é de quem abriu o Rewatch e só aparece depois da temporada do ano, para
// não revelar o resultado antes dos stories.
export type Medal =
  | { kind: "edition"; year: number }
  | { kind: "team"; year: number; team: ViewerProfileId };

export type MedalSource = {
  joinedAt: Date;
  teams: { year: number; team: string }[];
};

const FIRST_EDITION = 2026;
const FIRST_EDITION_LAST_JOIN_DAY = "2026-12-31";

const lastDayOfSeason = (year: number) => `${year + 1}-${SEASON_LAST_DAY}`;

export function profileMedals(
  { joinedAt, teams }: MedalSource,
  now: Date,
): Medal[] {
  const today = todayInSaoPaulo(now);
  const medals: Medal[] =
    todayInSaoPaulo(joinedAt) <= FIRST_EDITION_LAST_JOIN_DAY
      ? [{ kind: "edition", year: FIRST_EDITION }]
      : [];
  for (const { year, team } of teams) {
    // Time que o app não conhece mais (lista mudou) não vira medalha.
    const known = VIEWER_PROFILES.find(({ id }) => id === team);
    if (known && today > lastDayOfSeason(year)) {
      medals.push({ kind: "team", year, team: known.id });
    }
  }
  return medals;
}
