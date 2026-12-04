import {
  DISCOVER_GENRE_IDS,
  DISCOVER_MAX_GENRES,
  DISCOVER_MAX_PAGE,
  DISCOVER_MIN_YEAR,
  DISCOVER_RATING_STEPS,
  DISCOVER_SORTS,
  DISCOVER_YEAR_BANDS,
  SHELF_PROVIDER_IDS,
  type DiscoverGenreId,
  type DiscoverMediaType,
  type DiscoverRatingStep,
  type DiscoverSort,
  type DiscoverYearBand,
  type ShelfProviderId,
} from "@/contracts/catalog";

// Tipo do Descobrir na URL (`tipo`): Tudo não leva parâmetro; os outros levam
// o nome em português. É a lista da busca (`SearchMedia`) mais Novelas e
// Animes, que a busca por texto não tem.
export const DISCOVER_MEDIA_PARAMS = [
  "tudo",
  "series",
  "filmes",
  "novelas",
  "animes",
] as const;
export type DiscoverMedia = (typeof DISCOVER_MEDIA_PARAMS)[number];

const DISCOVER_MEDIA_TYPE_OF: Record<
  Exclude<DiscoverMedia, "tudo">,
  DiscoverMediaType
> = {
  series: "tv",
  filmes: "movie",
  novelas: "novelas",
  animes: "animes",
};

// Qualquer valor fora da lista (inclusive ausente) vale Tudo.
export function parseDiscoverMedia(
  value: string | null | undefined,
): DiscoverMedia {
  return DISCOVER_MEDIA_PARAMS.find((m) => m === value) ?? "tudo";
}

// Tipo de catálogo do filtro; `undefined` em Tudo (filmes e séries juntos).
export function discoverMediaTypeOf(
  media: DiscoverMedia,
): DiscoverMediaType | undefined {
  return media === "tudo" ? undefined : DISCOVER_MEDIA_TYPE_OF[media];
}

// Estado do Descobrir na URL (`/descobrir?tipo=series&genero=drama,crime&...`).
// Todo valor vem de lista fixa: o que não está na lista é ignorado, nunca vai
// para o catálogo. Valor padrão (Tudo, Mais votados, página 1) não vai na URL.
export type DiscoverState = {
  media: DiscoverMedia;
  genres: DiscoverGenreId[];
  providerId?: ShelfProviderId;
  yearBand?: DiscoverYearBand;
  year?: number;
  minRating?: DiscoverRatingStep;
  sort: DiscoverSort;
  page: number;
};

type Params = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

function oneOf<T extends string>(
  list: readonly T[],
  value: string,
): T | undefined {
  return list.find((item) => item === value);
}

export function currentYearLimit(now = new Date()): number {
  return now.getFullYear() + 1;
}

export function parseDiscoverParams(
  params: Params,
  now = new Date(),
): DiscoverState {
  const genres = [
    ...new Set(
      first(params.genero)
        .split(",")
        .map((id) => oneOf(DISCOVER_GENRE_IDS, id))
        .filter((id): id is DiscoverGenreId => id !== undefined),
    ),
  ].slice(0, DISCOVER_MAX_GENRES);

  const yearBand = oneOf(DISCOVER_YEAR_BANDS, first(params.decada));
  const rawYear = first(params.ano);
  const parsedYear = /^\d{4}$/.test(rawYear) ? Number(rawYear) : NaN;
  // Faixa e ano exato não se combinam: a faixa vence.
  const year =
    !yearBand &&
    parsedYear >= DISCOVER_MIN_YEAR &&
    parsedYear <= currentYearLimit(now)
      ? parsedYear
      : undefined;

  const requestedPage = Math.trunc(Number(first(params.pagina))) || 1;

  return {
    media: parseDiscoverMedia(first(params.tipo)),
    genres,
    providerId: oneOf(SHELF_PROVIDER_IDS, first(params.servico)),
    yearBand,
    year,
    minRating: oneOf(DISCOVER_RATING_STEPS, first(params.nota)),
    sort: oneOf(DISCOVER_SORTS, first(params.ordem)) ?? "votes",
    page: Math.min(Math.max(requestedPage, 1), DISCOVER_MAX_PAGE),
  };
}

// Algum filtro além do tipo (ou ordem fora do padrão): troca as prateleiras
// pela grade de resultados. Tudo, Séries e Filmes continuam mostrando as
// prateleiras; Novelas e Animes não têm prateleira própria e abrem direto a
// grade (decisão da #434).
export function hasGridFilters(state: DiscoverState): boolean {
  return (
    state.media === "novelas" ||
    state.media === "animes" ||
    state.genres.length > 0 ||
    state.providerId !== undefined ||
    state.yearBand !== undefined ||
    state.year !== undefined ||
    state.minRating !== undefined ||
    state.sort !== "votes"
  );
}

// Algum parâmetro de filtro na URL, tipo incluído: mostra o "Limpar".
export function hasAnyFilter(state: DiscoverState): boolean {
  return state.media !== "tudo" || hasGridFilters(state);
}

export function discoverHref(state: Partial<DiscoverState>): string {
  const params = new URLSearchParams();
  if (state.media && state.media !== "tudo") params.set("tipo", state.media);
  if (state.genres?.length) params.set("genero", state.genres.join(","));
  if (state.providerId) params.set("servico", state.providerId);
  if (state.yearBand) params.set("decada", state.yearBand);
  else if (state.year) params.set("ano", String(state.year));
  if (state.minRating) params.set("nota", state.minRating);
  if (state.sort && state.sort !== "votes") params.set("ordem", state.sort);
  if (state.page && state.page > 1) params.set("pagina", String(state.page));
  const query = params.toString();
  return query ? `/descobrir?${query}` : "/descobrir";
}

// Entrada do caso de uso `discoverCatalog` para o estado da URL.
export function discoverInputOf(state: DiscoverState) {
  return {
    page: state.page,
    mediaType: discoverMediaTypeOf(state.media),
    genres: state.genres,
    providerId: state.providerId,
    yearBand: state.yearBand,
    year: state.year,
    minRating: state.minRating,
    sort: state.sort,
  };
}

// Gêneros que o TMDB não tem para séries: com um deles, só filmes respondem.
export const GENRES_WITHOUT_SERIES: readonly DiscoverGenreId[] = [
  "terror",
  "romance",
  "suspense",
  "musica",
  "historia",
];
