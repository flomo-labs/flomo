// Tipos do filtro do Descobrir e o tipo de catálogo de cada um. A barra de
// filtros só oferece tudo, séries e filmes; novelas e animes ficam aqui para a
// #434 (ligação com o filtro de tipo do back, #433).
export const MEDIA_SEGMENTS = {
  tudo: "all",
  series: "tv",
  filmes: "movie",
  novelas: "novelas",
  animes: "animes",
} as const;
export type MediaSegment = keyof typeof MEDIA_SEGMENTS;
