import { SEASON_LAST_DAY } from "../recap/season";
import { todayInSaoPaulo } from "../stats/window";

// Medalhas do perfil (#1030). A "Rewatch 2026" é de toda conta criada até o
// fim da temporada de 2026 (horário de Brasília). Não depende de ter assistido.
export type Medal = { kind: "edition"; year: number };

const FIRST_EDITION = 2026;
const FIRST_EDITION_LAST_DAY = `${FIRST_EDITION + 1}-${SEASON_LAST_DAY}`;

export function profileMedals(joinedAt: Date): Medal[] {
  return todayInSaoPaulo(joinedAt) <= FIRST_EDITION_LAST_DAY
    ? [{ kind: "edition", year: FIRST_EDITION }]
    : [];
}
