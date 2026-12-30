import type { ImportPendingRow } from "./ports";

// O que identifica a série do arquivo numa pendência: o id dela, para não
// misturar séries de mesmo nome. Linha antiga, sem id, junta só os episódios
// pelo nome. Nulo = decide sozinha.
export function seriesKeyOf(row: ImportPendingRow): string | null {
  if (row.kind === "movie") return null;
  if (row.seriesTvdb !== null) return `tvdb:${row.seriesTvdb}`;
  return row.kind === "episode" ? `name:${row.rawTitle}` : null;
}
