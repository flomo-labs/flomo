import type { ImportItem } from "@/contracts/import";
import { type ParseStats, parseTvTimeFormat3 } from "./tvtime-format3";

// TV Time, JSON da extensão de navegador (formato 2): os mesmos esquemas de
// `shows.json` e `movies.json` do formato 3, sem nota nem vontade de ver.
// Por isso reaproveita o parser do formato 3, sem o `activity_history.csv`.
export function parseTvTimeExtension(input: {
  seriesJson?: string;
  moviesJson?: string;
  now: Date;
}): { items: ImportItem[]; stats: ParseStats } {
  return parseTvTimeFormat3({
    showsJson: input.seriesJson,
    moviesJson: input.moviesJson,
    now: input.now,
  });
}
