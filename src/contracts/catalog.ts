import { z } from "zod";

// Entradas dos casos de uso do catálogo (Fase 1.1). A web e o futuro app
// mobile validam com os mesmos schemas (ADR-004).

export const MEDIA_TYPES = ["movie", "tv"] as const;
export type MediaType = (typeof MEDIA_TYPES)[number];

export const SEARCH_QUERY_MAX_LENGTH = 100;
// O TMDB não devolve páginas além da 500.
export const SEARCH_MAX_PAGE = 500;

export const catalogSearchInputSchema = z.object({
  query: z
    .string()
    .trim()
    .min(1, "Digite o que você quer buscar.")
    .max(
      SEARCH_QUERY_MAX_LENGTH,
      `A busca pode ter no máximo ${SEARCH_QUERY_MAX_LENGTH} caracteres.`,
    ),
  page: z.coerce.number().int().min(1).max(SEARCH_MAX_PAGE).default(1),
  // Sem `mediaType`, busca filmes e séries juntos.
  mediaType: z.enum(MEDIA_TYPES).optional(),
});
export type CatalogSearchInput = z.input<typeof catalogSearchInputSchema>;

// Sugestões enquanto o usuário digita: a partir de 2 letras, só a primeira
// página da busca, limitada a poucos títulos.
export const SUGGESTION_MIN_LENGTH = 2;
export const SUGGESTION_LIMIT = 5;

export const suggestionsInputSchema = z.object({
  query: z
    .string()
    .trim()
    .min(SUGGESTION_MIN_LENGTH, "Digite pelo menos 2 letras.")
    .max(
      SEARCH_QUERY_MAX_LENGTH,
      `A busca pode ter no máximo ${SEARCH_QUERY_MAX_LENGTH} caracteres.`,
    ),
});
export type SuggestionsInput = z.input<typeof suggestionsInputSchema>;

// Resposta de GET /api/sugestoes: só o que a lista mostra.
export type Suggestion = {
  mediaType: "movie" | "tv";
  externalId: string;
  title: string;
  year: string | null;
  posterPath: string | null;
};

// Referência de um título no provedor de catálogo (hoje o TMDB), usada só
// para abrir um resultado de busca que ainda não está no banco. Dentro do
// Flomo o título é identificado pelo uuid (o id do provedor nunca é PK).
export const catalogRefSchema = z.object({
  mediaType: z.enum(MEDIA_TYPES),
  externalId: z.string().regex(/^[1-9][0-9]{0,9}$/, "Id externo inválido."),
});
export type CatalogRefInput = z.input<typeof catalogRefSchema>;

export const titleIdSchema = z.object({
  titleId: z.uuid("Título inválido."),
});

// Correção de gênero por quem administra (#468): `present` diz se o gênero
// deve valer para o título.
export const setTitleGenreInputSchema = z.object({
  titleId: z.uuid(),
  genreId: z.uuid(),
  present: z.boolean(),
});
export type SetTitleGenreInput = z.infer<typeof setTitleGenreInputSchema>;

// Categorias de um título (#92). Filme só pode ser filme, anime ou
// documentário; série tem as demais.
export const TITLE_CATEGORIES = [
  "movie",
  "series",
  "soap_opera",
  "anime",
  "tv_show",
  "documentary",
] as const;
export type TitleCategory = (typeof TITLE_CATEGORIES)[number];

// Correção de categoria por quem administra (#92).
export const setTitleCategoryInputSchema = z.object({
  titleId: z.uuid(),
  category: z.enum(TITLE_CATEGORIES),
});
export type SetTitleCategoryInput = z.infer<typeof setTitleCategoryInputSchema>;

// Elenco de um título; com `seasonNumber` e `episodeNumber` juntos, o do
// episódio (elenco fixo da série mais os convidados daquele episódio).
export const titleCastInputSchema = z
  .object({
    titleId: z.uuid("Título inválido."),
    seasonNumber: z.coerce.number().int().min(0).max(9999).optional(),
    episodeNumber: z.coerce.number().int().min(0).max(9999).optional(),
  })
  .refine(
    (v) => (v.seasonNumber === undefined) === (v.episodeNumber === undefined),
    {
      message: "Informe a temporada e o episódio juntos.",
    },
  );

export const seasonEpisodesInputSchema = z.object({
  titleId: z.uuid("Título inválido."),
  seasonNumber: z.coerce.number().int().min(0).max(9999),
});

// Prateleiras do Descobrir (Fase 1.2b): em alta, nos cinemas e "em alta no
// serviço X". Os serviços são uma lista fixa (os principais do Brasil, ids de
// provedor do TMDB), para a entrada nunca virar parâmetro livre do provedor.
export const SHELF_PROVIDER_IDS = [
  "8",
  "119",
  "337",
  "1899",
  "350",
  "531",
  "307",
] as const;
export type ShelfProviderId = (typeof SHELF_PROVIDER_IDS)[number];

// `feminine`: como a marca se refere a si mesma em português ("na Netflix",
// "no Apple TV"); define o artigo do título da prateleira.
const SHELF_PROVIDER_INFO: Record<
  ShelfProviderId,
  { name: string; feminine: boolean }
> = {
  "8": { name: "Netflix", feminine: true },
  "119": { name: "Prime Video", feminine: false },
  "337": { name: "Disney+", feminine: false },
  "1899": { name: "HBO Max", feminine: true },
  "350": { name: "Apple TV", feminine: false },
  "531": { name: "Paramount+", feminine: false },
  "307": { name: "Globoplay", feminine: false },
};

// Em ordem alfabética (é a ordem do seletor no Descobrir; o primeiro é o padrão).
export const SHELF_PROVIDERS = SHELF_PROVIDER_IDS.map((id) => ({
  id,
  ...SHELF_PROVIDER_INFO[id],
})).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));

// "all" mistura filmes e séries na mesma prateleira, ordenados por popularidade;
// "novelas" são as séries classificadas como novela e "animes" as séries e
// filmes classificados como anime (ver provider do TMDB).
export const SHELF_MEDIA_TYPES = [
  "all",
  ...MEDIA_TYPES,
  "novelas",
  "animes",
] as const;

// Tipo das listas "em alta" e "nos cinemas" (filtro no topo de Descobrir):
// "all" (padrão) é o comportamento anterior.
export const SHELF_TYPE_FILTERS = ["all", ...MEDIA_TYPES] as const;
export type ShelfTypeFilter = (typeof SHELF_TYPE_FILTERS)[number];

export const shelfInputSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("trending"),
    mediaType: z.enum(SHELF_TYPE_FILTERS).default("all"),
  }),
  z.object({
    kind: z.literal("now_playing"),
    mediaType: z.enum(SHELF_TYPE_FILTERS).default("all"),
  }),
  z.object({
    kind: z.literal("provider"),
    mediaType: z.enum(SHELF_MEDIA_TYPES),
    providerId: z.enum(SHELF_PROVIDER_IDS),
  }),
  // Recomendados do TMDB para um título ("Porque você assistiu X", #1200).
  z.object({
    kind: z.literal("recommended"),
    mediaType: z.enum(MEDIA_TYPES),
    externalId: z.string().regex(/^[1-9][0-9]{0,9}$/),
  }),
]);
export type ShelfInput = z.input<typeof shelfInputSchema>;
export type ShelfQuery = z.output<typeof shelfInputSchema>;

// Descobrir com filtros (#237): o discover sem texto, com filtros de gênero,
// serviço, ano, nota e ordenação. Todos os valores vêm de listas fixas aqui:
// a entrada nunca vira parâmetro livre do provedor. O mapeamento para os ids
// do provedor (que mudam entre filme e série) fica no adaptador.

// `label` é o nome em português para a tela de filtros.
export const DISCOVER_GENRES = [
  { id: "acao", label: "Ação" },
  { id: "animacao", label: "Animação" },
  { id: "aventura", label: "Aventura" },
  { id: "comedia", label: "Comédia" },
  { id: "crime", label: "Crime" },
  { id: "documentario", label: "Documentário" },
  { id: "drama", label: "Drama" },
  { id: "familia", label: "Família" },
  { id: "fantasia", label: "Fantasia" },
  { id: "faroeste", label: "Faroeste" },
  { id: "ficcao-cientifica", label: "Ficção científica" },
  { id: "guerra", label: "Guerra" },
  { id: "historia", label: "História" },
  { id: "misterio", label: "Mistério" },
  { id: "musica", label: "Música" },
  { id: "romance", label: "Romance" },
  { id: "suspense", label: "Suspense" },
  { id: "terror", label: "Terror" },
] as const;
export const DISCOVER_GENRE_IDS = DISCOVER_GENRES.map((g) => g.id) as [
  (typeof DISCOVER_GENRES)[number]["id"],
  ...(typeof DISCOVER_GENRES)[number]["id"][],
];
export type DiscoverGenreId = (typeof DISCOVER_GENRE_IDS)[number];
export const DISCOVER_MAX_GENRES = 2;

// Faixas de ano; "all" é o mesmo que não filtrar. O ano exato é um campo à
// parte (`year`), e as duas formas não se combinam.
export const DISCOVER_YEAR_BANDS = [
  "2020s",
  "2010s",
  "2000s",
  "before2000",
] as const;
export type DiscoverYearBand = (typeof DISCOVER_YEAR_BANDS)[number];
export const DISCOVER_MIN_YEAR = 1900;

// Limites da faixa de nota em estrelas (escala 0 a 5 do Flomo), de meia em meia.
export const DISCOVER_RATING_VALUES = [
  "0",
  "0.5",
  "1",
  "1.5",
  "2",
  "2.5",
  "3",
  "3.5",
  "4",
  "4.5",
  "5",
] as const;
export type DiscoverRatingValue = (typeof DISCOVER_RATING_VALUES)[number];

// "votes" (padrão): mais votados; "rating": melhor nota; "popularity".
export const DISCOVER_SORTS = ["votes", "rating", "popularity"] as const;
export type DiscoverSort = (typeof DISCOVER_SORTS)[number];

// Teto de páginas do Descobrir com filtros (o catálogo inteiro tem milhares
// de títulos por combinação; passar daqui não ajuda ninguém e encheria o cache).
export const DISCOVER_MAX_PAGE = 20;

// Chaves que só existem no Descobrir: a busca por texto recusa a combinação.
export const DISCOVER_FILTER_KEYS = [
  "genres",
  "providerId",
  "yearBand",
  "year",
  "minRating",
  "maxRating",
  "sort",
] as const;

// Tipo do Descobrir com filtros: filmes e séries, mais "novelas", "animes",
// "programas" e "documentarios" (ver provider do TMDB). Sem tipo, mistura
// filmes e séries.
export const DISCOVER_MEDIA_TYPES = [
  ...MEDIA_TYPES,
  "novelas",
  "animes",
  "programas",
  "documentarios",
] as const;
export type DiscoverMediaType = (typeof DISCOVER_MEDIA_TYPES)[number];

export const catalogDiscoverInputSchema = z
  .object({
    page: z.coerce.number().int().min(1).max(DISCOVER_MAX_PAGE).default(1),
    // Sem `mediaType`, mistura filmes e séries.
    mediaType: z.enum(DISCOVER_MEDIA_TYPES).optional(),
    genres: z
      .array(z.enum(DISCOVER_GENRE_IDS))
      .max(
        DISCOVER_MAX_GENRES,
        `Escolha no máximo ${DISCOVER_MAX_GENRES} gêneros.`,
      )
      .default([]),
    providerId: z.enum(SHELF_PROVIDER_IDS).optional(),
    yearBand: z.enum(DISCOVER_YEAR_BANDS).optional(),
    year: z.coerce
      .number()
      .int()
      .min(DISCOVER_MIN_YEAR, "Ano inválido.")
      .optional(),
    minRating: z.enum(DISCOVER_RATING_VALUES).optional(),
    maxRating: z.enum(DISCOVER_RATING_VALUES).optional(),
    sort: z.enum(DISCOVER_SORTS).default("votes"),
  })
  // O teto do ano é conferido na hora de validar (e não ao carregar o módulo),
  // para não ficar velho num servidor ou app aberto na virada do ano.
  .refine(
    (v) => v.year === undefined || v.year <= new Date().getFullYear() + 1,
    {
      message: "Ano inválido.",
      path: ["year"],
    },
  )
  .refine((v) => v.yearBand === undefined || v.year === undefined, {
    message: "Escolha uma faixa de anos ou um ano, não os dois.",
    path: ["year"],
  })
  .refine(
    (v) =>
      v.minRating === undefined ||
      v.maxRating === undefined ||
      Number(v.minRating) <= Number(v.maxRating),
    {
      message: "A nota mínima não pode passar da máxima.",
      path: ["minRating"],
    },
  );
export type CatalogDiscoverInput = z.input<typeof catalogDiscoverInputSchema>;
export type DiscoverQuery = z.output<typeof catalogDiscoverInputSchema>;
