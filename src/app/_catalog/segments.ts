// Tipos do Descobrir que têm prateleiras ("Em alta" e "Nos cinemas") e o tipo de
// catálogo de cada um. Novelas e Animes não entram: abrem direto a grade de
// resultados (ver `hasGridFilters`).
export const MEDIA_SEGMENTS = {
  tudo: "all",
  series: "tv",
  filmes: "movie",
} as const;
export type MediaSegment = keyof typeof MEDIA_SEGMENTS;
