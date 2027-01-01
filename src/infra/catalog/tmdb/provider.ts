import { z } from "zod";
import {
  DISCOVER_MAX_PAGE,
  type DiscoverGenreId,
  type DiscoverQuery,
  type DiscoverYearBand,
} from "@/contracts/catalog";
import {
  ANIME_COUNTRY,
  classifyTitle,
  SOAP_OPERA_COUNTRIES,
} from "@/domain/catalog/categories";
import {
  CatalogUnavailableError,
  type CatalogProvider,
} from "@/domain/catalog/ports";
import {
  CAST_LIMIT,
  GUEST_CAST_LIMIT,
  type CatalogRef,
  type MediaType,
  type ProviderEpisode,
  type ProviderSeason,
  type ProviderTitle,
  type SearchItem,
  type SearchPage,
  type TitleStatus,
  type WatchProvider,
  type WatchProviders,
  type CastMember,
} from "@/domain/catalog/types";
import type { TmdbClient } from "./client";

// Adaptador do TMDB para a porta `CatalogProvider`: traduz as respostas da
// API para os tipos do domínio, guardando só os campos que o Flomo usa.

export const TMDB_PROVIDER = "tmdb";

// O TMDB aceita até 20 itens em `append_to_response`: as temporadas vêm em
// lotes de 20 por chamada.
const SEASONS_PER_REQUEST = 20;

// O TMDB manda "" quando não tem o dado.
const optionalText = z
  .string()
  .nullish()
  .transform((value) => (value ? value : null));
const optionalDate = z
  .string()
  .nullish()
  .transform((value) =>
    value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null,
  );
const optionalMinutes = z
  .number()
  .nullish()
  .transform((value) =>
    typeof value === "number" && value > 0 ? Math.round(value) : null,
  );

// O TMDB manda 0 e 0 para título sem voto; fora da faixa 0 a 10 é dado ruim.
// Nos dois casos fica sem nota, sem derrubar o título.
const voteAverage = z
  .number()
  .nullish()
  .transform((v) => (typeof v === "number" && v >= 0 && v <= 10 ? v : null));
const voteCount = z
  .number()
  .int()
  .nullish()
  .transform((v) => (typeof v === "number" && v > 0 ? v : null));

function vote(average: number | null, count: number | null) {
  return count === null || average === null
    ? { voteAverage: null, voteCount: null }
    : { voteAverage: Math.round(average * 10) / 10, voteCount: count };
}

const searchResultSchema = z.object({
  page: z.number(),
  total_pages: z.number(),
  total_results: z.number(),
  results: z.array(
    z.looseObject({
      media_type: z.string().optional(),
      adult: z.boolean().nullish(),
      popularity: z.number().nullish(),
    }),
  ),
});

const searchMovieSchema = z.object({
  id: z.number().int().positive(),
  title: z.string(),
  original_title: z.string(),
  original_language: optionalText,
  release_date: optionalDate,
  overview: optionalText,
  poster_path: optionalText,
});

const searchTvSchema = z.object({
  id: z.number().int().positive(),
  name: z.string(),
  original_name: z.string(),
  original_language: optionalText,
  first_air_date: optionalDate,
  overview: optionalText,
  poster_path: optionalText,
});

const genreSchema = z.object({ id: z.number().int(), name: z.string() });

const movieSchema = z.object({
  id: z.number().int().positive(),
  title: z.string(),
  original_title: z.string(),
  original_language: optionalText,
  release_date: optionalDate,
  runtime: optionalMinutes,
  status: optionalText,
  overview: optionalText,
  poster_path: optionalText,
  backdrop_path: optionalText,
  vote_average: voteAverage,
  vote_count: voteCount,
  genres: z.array(genreSchema).default([]),
  origin_country: z.array(z.string()).default([]),
});

const tvSchema = z.object({
  id: z.number().int().positive(),
  name: z.string(),
  original_name: z.string(),
  original_language: optionalText,
  first_air_date: optionalDate,
  episode_run_time: z.array(z.number()).default([]),
  status: optionalText,
  overview: optionalText,
  poster_path: optionalText,
  backdrop_path: optionalText,
  vote_average: voteAverage,
  vote_count: voteCount,
  genres: z.array(genreSchema).default([]),
  origin_country: z.array(z.string()).default([]),
  type: optionalText,
  // Só vem na chamada que pede `append_to_response=keywords`.
  keywords: z
    .object({
      results: z.array(z.object({ id: z.number().int() })).default([]),
    })
    .nullish(),
  seasons: z
    .array(z.object({ season_number: z.number().int().nonnegative() }))
    .default([]),
});

const episodeSchema = z.object({
  episode_number: z.number().int().nonnegative(),
  name: optionalText,
  overview: optionalText,
  air_date: optionalDate,
  runtime: optionalMinutes,
  still_path: optionalText,
});

const seasonSchema = z.object({
  season_number: z.number().int().nonnegative(),
  name: optionalText,
  overview: optionalText,
  air_date: optionalDate,
  poster_path: optionalText,
  // Validados um a um em `mapSeason`.
  episodes: z.array(z.unknown()).default([]),
});

// Status do TMDB -> status do Flomo.
const MOVIE_STATUS: Record<string, TitleStatus> = {
  Rumored: "planned",
  Planned: "planned",
  "In Production": "in_production",
  "Post Production": "in_production",
  Released: "released",
  Canceled: "canceled",
};
const TV_STATUS: Record<string, TitleStatus> = {
  Planned: "planned",
  Pilot: "in_production",
  "In Production": "in_production",
  "Returning Series": "returning",
  Ended: "ended",
  Canceled: "canceled",
};

function parse<T>(schema: z.ZodType<T>, data: unknown, path: string): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new CatalogUnavailableError(
      `Resposta inesperada do TMDB em ${path}.`,
      { cause: result.error },
    );
  }
  return result.data;
}

// Um item de lista (busca ou prateleira) do TMDB. `null` para pessoas e itens
// malformados, que são ignorados sem derrubar a lista.
function mapListItem(
  result: { media_type?: string },
  mediaType: string | undefined,
): SearchItem | null {
  if (mediaType === "movie") {
    const movie = searchMovieSchema.safeParse(result);
    if (!movie.success) return null;
    return {
      ref: { mediaType: "movie", externalId: String(movie.data.id) },
      title: movie.data.title || movie.data.original_title,
      originalTitle: movie.data.original_title,
      originalLanguage: movie.data.original_language,
      releaseDate: movie.data.release_date,
      overview: movie.data.overview,
      posterPath: movie.data.poster_path,
    };
  }
  if (mediaType === "tv") {
    const tv = searchTvSchema.safeParse(result);
    if (!tv.success) return null;
    return {
      ref: { mediaType: "tv", externalId: String(tv.data.id) },
      title: tv.data.name || tv.data.original_name,
      originalTitle: tv.data.original_name,
      originalLanguage: tv.data.original_language,
      releaseDate: tv.data.first_air_date,
      overview: tv.data.overview,
      posterPath: tv.data.poster_path,
    };
  }
  return null;
}

// Na busca por tipo (`search/movie`, `search/tv`) os itens não trazem
// `media_type`: o tipo vem da própria consulta.
export function mapSearch(data: unknown, mediaType?: MediaType): SearchPage {
  const raw = parse(
    searchResultSchema,
    data,
    mediaType ? `search/${mediaType}` : "search/multi",
  );
  // Pessoas também aparecem na busca multi; o catálogo ainda não tem pessoas.
  // A popularidade fica no item para desempatar a busca (opcional: só entra
  // quando o TMDB a devolve).
  const items = raw.results.flatMap((result) => {
    const item = mapListItem(result, mediaType ?? result.media_type);
    if (item === null) return [];
    return [
      typeof result.popularity === "number"
        ? { ...item, popularity: result.popularity }
        : item,
    ];
  });
  return {
    page: raw.page,
    totalPages: raw.total_pages,
    totalResults: raw.total_results,
    items,
  };
}

const findResultSchema = z.object({
  movie_results: z.array(z.looseObject({ id: z.number() })).default([]),
  tv_results: z.array(z.looseObject({ id: z.number() })).default([]),
  tv_episode_results: z
    .array(
      z.looseObject({
        show_id: z.number(),
        season_number: z.number(),
        episode_number: z.number(),
      }),
    )
    .default([]),
});

export function mapFind(data: unknown) {
  const raw = parse(findResultSchema, data, "find");
  return {
    movies: raw.movie_results.map((r) => ({
      mediaType: "movie" as const,
      externalId: String(r.id),
    })),
    series: raw.tv_results.map((r) => ({
      mediaType: "tv" as const,
      externalId: String(r.id),
    })),
    episodes: raw.tv_episode_results.map((r) => ({
      show: { mediaType: "tv" as const, externalId: String(r.show_id) },
      season: r.season_number,
      number: r.episode_number,
    })),
  };
}

// Novelas: séries com o gênero Soap ou a palavra-chave "telenovela", só dos
// países em que a classificação tem alta certeza (Brasil, América Latina de
// língua espanhola, Portugal e Espanha). Fora dessa lista o Soap traz
// seriados americanos e a palavra-chave mistura animes e desenhos.
const TMDB_GENRE_SOAP = 10766;
const TMDB_KEYWORD_TELENOVELA = 199262;

// Animes: séries e filmes com o gênero Animação (o mesmo id nos dois tipos)
// e origem no Japão. Animação de outros países (desenhos ocidentais, donghua,
// animação coreana) fica de fora até a classificação ser medida.
const TMDB_GENRE_ANIMATION = 16;

// Categoria do título (#92): os dados do TMDB viram os sinais da regra.
const TMDB_GENRE_DOCUMENTARY = 99;
const TMDB_PROGRAM_TYPES = ["Reality", "Talk Show", "News"];
// Os mesmos formatos, como o filtro `with_type` do `discover` pede.
const TMDB_PROGRAM_TYPE_IDS = "1|3|5";

function categoryOf(
  mediaType: "movie" | "tv",
  data: {
    genres: { id: number }[];
    origin_country: string[];
    type?: string | null;
    keywords?: { results: { id: number }[] } | null;
  },
) {
  const has = (id: number) => data.genres.some((g) => g.id === id);
  return classifyTitle({
    mediaType,
    originCountries: data.origin_country,
    soapOpera:
      has(TMDB_GENRE_SOAP) ||
      (data.keywords?.results.some((k) => k.id === TMDB_KEYWORD_TELENOVELA) ??
        false),
    animation: has(TMDB_GENRE_ANIMATION),
    tvShow: TMDB_PROGRAM_TYPES.includes(data.type ?? ""),
    documentary: data.type === "Documentary" || has(TMDB_GENRE_DOCUMENTARY),
  });
}

const TMDB_PAGE_SIZE = 20;

// Prateleira: `trending/all` traz `media_type` em cada item; `now_playing` e
// `discover` não, e o tipo vem da própria consulta. Fica de fora o conteúdo
// adulto (mesmo com `include_adult=false`, o `trending` pode trazê-lo) e o que
// não tem pôster, que não serve numa vitrine.
export function mapShelf(
  data: unknown,
  defaultMediaType: "movie" | "tv" | null,
  limit: number,
  path: string,
): SearchItem[] {
  return mapShelfRanked(data, defaultMediaType, path)
    .map(({ item }) => item)
    .slice(0, limit);
}

// Igual a `mapShelf`, mas guarda a popularidade do TMDB de cada item para
// permitir ordenar listas de filmes e séries juntas.
function mapShelfRanked(
  data: unknown,
  defaultMediaType: "movie" | "tv" | null,
  path: string,
): { item: SearchItem; popularity: number }[] {
  const raw = parse(searchResultSchema, data, path);
  return raw.results
    .filter((result) => result.adult !== true)
    .flatMap((result) => {
      const item = mapListItem(
        result,
        result.media_type ?? defaultMediaType ?? undefined,
      );
      if (item === null || item.posterPath === null) return [];
      const popularity =
        typeof result.popularity === "number" ? result.popularity : 0;
      return [{ item, popularity }];
    });
}

export function mapMovie(data: unknown, locale: string): ProviderTitle {
  const movie = parse(movieSchema, data, "movie");
  return {
    ref: { mediaType: "movie", externalId: String(movie.id) },
    originalTitle: movie.original_title,
    originalLanguage: movie.original_language,
    releaseDate: movie.release_date,
    runtime: movie.runtime,
    status: (movie.status && MOVIE_STATUS[movie.status]) || "unknown",
    backdropPath: movie.backdrop_path,
    ...vote(movie.vote_average, movie.vote_count),
    translation: {
      locale,
      title: movie.title || movie.original_title,
      overview: movie.overview,
      posterPath: movie.poster_path,
    },
    genres: movie.genres.map((g) => ({
      externalId: String(g.id),
      name: g.name,
    })),
    category: categoryOf("movie", movie),
    seasons: [],
  };
}

// Dado malformado numa temporada ou num episódio descarta só aquele item,
// sem derrubar a série inteira (como na busca). Número de episódio repetido
// fica com a última ocorrência.
function mapSeason(data: unknown): ProviderSeason | null {
  const parsed = seasonSchema.safeParse(data);
  if (!parsed.success) return null;
  const season = parsed.data;
  const byNumber = new Map<number, ProviderEpisode>();
  for (const raw of season.episodes) {
    const episode = episodeSchema.safeParse(raw);
    if (!episode.success) continue;
    const e = episode.data;
    byNumber.set(e.episode_number, {
      episodeNumber: e.episode_number,
      name: e.name,
      overview: e.overview,
      airDate: e.air_date,
      runtime: e.runtime,
      stillPath: e.still_path,
    });
  }
  return {
    seasonNumber: season.season_number,
    name: season.name,
    overview: season.overview,
    airDate: season.air_date,
    posterPath: season.poster_path,
    episodes: [...byNumber.values()].sort(
      (a, b) => a.episodeNumber - b.episodeNumber,
    ),
  };
}

// `details` é a resposta de `tv/{id}`; `appended` junta as respostas que
// trouxeram as temporadas (`season/N` em `append_to_response`).
export function mapTv(
  details: unknown,
  appended: Record<string, unknown>,
  locale: string,
): ProviderTitle {
  const tv = parse(tvSchema, details, "tv");
  const runtimes = tv.episode_run_time.filter((m) => m > 0);
  const seasons = tv.seasons
    .map((s) => appended[`season/${s.season_number}`])
    .map(mapSeason)
    .filter((season) => season !== null);
  return {
    ref: { mediaType: "tv", externalId: String(tv.id) },
    originalTitle: tv.original_name,
    originalLanguage: tv.original_language,
    releaseDate: tv.first_air_date,
    runtime: runtimes.length > 0 ? Math.round(Math.min(...runtimes)) : null,
    status: (tv.status && TV_STATUS[tv.status]) || "unknown",
    backdropPath: tv.backdrop_path,
    ...vote(tv.vote_average, tv.vote_count),
    translation: {
      locale,
      title: tv.name || tv.original_name,
      overview: tv.overview,
      posterPath: tv.poster_path,
    },
    genres: tv.genres.map((g) => ({ externalId: String(g.id), name: g.name })),
    category: categoryOf("tv", tv),
    seasons,
  };
}

const watchProviderSchema = z.object({
  provider_id: z.number().int().positive(),
  provider_name: z.string().min(1),
  logo_path: optionalText,
  display_priority: z.number().nullish(),
});

function asArray(raw: unknown): unknown[] {
  return Array.isArray(raw) ? raw : [];
}

// Cada lista é validada item a item: um provedor malformado some, sem derrubar
// os demais.
function mapProviderList(raw: unknown): WatchProvider[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .flatMap((item) => {
      const parsed = watchProviderSchema.safeParse(item);
      return parsed.success ? [parsed.data] : [];
    })
    .sort(
      (a, b) =>
        (a.display_priority ?? Infinity) - (b.display_priority ?? Infinity),
    )
    .map((p) => ({
      id: String(p.provider_id),
      name: p.provider_name,
      logoPath: p.logo_path,
    }));
}

const watchProvidersSchema = z.object({
  results: z.record(z.string(), z.unknown()).default({}),
});

// Só aceita o link da página do TMDB (vai para um <a href>).
function tmdbLink(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  try {
    const url = new URL(raw);
    return url.protocol === "https:" && url.hostname === "www.themoviedb.org"
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

export function mapWatchProviders(
  data: unknown,
  country: string,
): WatchProviders {
  const { results } = parse(watchProvidersSchema, data, "watch/providers");
  const entry = results[country];
  const offer =
    entry && typeof entry === "object"
      ? (entry as Record<string, unknown>)
      : {};
  return {
    country,
    link: tmdbLink(offer.link),
    flatrate: mapProviderList(offer.flatrate),
    // O TMDB pode listar o mesmo serviço em `free` e em `ads`.
    free: mapProviderList([
      ...asArray(offer.free),
      ...asArray(offer.ads),
    ]).filter((p, i, all) => all.findIndex((q) => q.id === p.id) === i),
    rent: mapProviderList(offer.rent),
    buy: mapProviderList(offer.buy),
  };
}

const castPersonSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().min(1),
  character: optionalText,
  profile_path: optionalText,
});

const creditsSchema = z.object({
  cast: z.array(z.unknown()).default([]),
  guest_stars: z.array(z.unknown()).default([]),
});

// Lista validada item a item (um nome malformado some, sem derrubar o resto);
// o TMDB já devolve na ordem de destaque.
function mapCastList(
  raw: readonly unknown[],
  guest: boolean,
  limit: number,
): CastMember[] {
  return raw
    .flatMap((item) => {
      const parsed = castPersonSchema.safeParse(item);
      return parsed.success ? [parsed.data] : [];
    })
    .slice(0, limit)
    .map((p) => ({
      personId: String(p.id),
      name: p.name,
      character: p.character,
      profilePath: p.profile_path,
      guest,
    }));
}

// Elenco de todas as temporadas (`aggregate_credits`): cada pessoa traz a lista
// de papéis e o total de episódios. O `credits` da série só tem a temporada
// mais recente; aqui o elenco recente vem na frente e, depois, quem só
// apareceu antes, de quem mais atuou para quem menos. O personagem é o papel
// com mais episódios.
const aggregateCastSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().min(1),
  profile_path: optionalText,
  total_episode_count: z.number().default(0),
  roles: z
    .array(
      z.object({
        character: optionalText,
        episode_count: z.number().default(0),
      }),
    )
    .default([]),
});

export function mergeSeriesCast(
  latest: readonly unknown[],
  aggregate: unknown,
): unknown[] {
  const parsed = z
    .object({ cast: z.array(z.unknown()).default([]) })
    .safeParse(aggregate);
  if (!parsed.success) return [...latest];
  const seen = new Set(
    latest.flatMap((item) => {
      const p = castPersonSchema.safeParse(item);
      return p.success ? [p.data.id] : [];
    }),
  );
  const older = parsed.data.cast
    .flatMap((item) => {
      const p = aggregateCastSchema.safeParse(item);
      return p.success && !seen.has(p.data.id) ? [p.data] : [];
    })
    .sort((a, b) => b.total_episode_count - a.total_episode_count)
    .map((p) => ({
      id: p.id,
      name: p.name,
      profile_path: p.profile_path,
      character:
        [...p.roles].sort((a, b) => b.episode_count - a.episode_count)[0]
          ?.character ?? null,
    }));
  return [...latest, ...older];
}

// Elenco fixo primeiro, depois os convidados do episódio que não estão nele.
export function mapCast(data: unknown): CastMember[] {
  const { cast, guest_stars } = parse(creditsSchema, data, "credits");
  const regulars = mapCastList(cast, false, CAST_LIMIT);
  const seen = new Set(regulars.map((m) => m.personId));
  const guests = mapCastList(guest_stars, true, GUEST_CAST_LIMIT).filter(
    (m) => !seen.has(m.personId),
  );
  return [...regulars, ...guests];
}

// Descobrir com filtros: gêneros do Flomo -> "receita" do TMDB por tipo. Os
// ids de gênero são diferentes em filme e em série (série junta Ação e
// Aventura, e Fantasia e Ficção científica) e a série não tem Terror,
// Romance, Suspense, Música nem História. Nesses cinco, a série usa
// palavras-chave do TMDB (medidas em 2026-12-04, #430): `keywords` são
// alternativas (OU) entre si e se somam (E) ao resto do filtro. Terror e
// Suspense dão bons resultados; Romance é mais ruidoso (a palavra-chave é
// frouxa). O contrato do Flomo não muda se um dia outra fonte entrar.
type GenreRecipe = { genre?: number; keywords?: readonly number[] };
const DISCOVER_GENRE_TMDB: Record<
  DiscoverGenreId,
  { movie: GenreRecipe; tv: GenreRecipe }
> = {
  acao: { movie: { genre: 28 }, tv: { genre: 10759 } },
  animacao: { movie: { genre: 16 }, tv: { genre: 16 } },
  aventura: { movie: { genre: 12 }, tv: { genre: 10759 } },
  comedia: { movie: { genre: 35 }, tv: { genre: 35 } },
  crime: { movie: { genre: 80 }, tv: { genre: 80 } },
  documentario: { movie: { genre: 99 }, tv: { genre: 99 } },
  drama: { movie: { genre: 18 }, tv: { genre: 18 } },
  familia: { movie: { genre: 10751 }, tv: { genre: 10751 } },
  fantasia: { movie: { genre: 14 }, tv: { genre: 10765 } },
  faroeste: { movie: { genre: 37 }, tv: { genre: 37 } },
  "ficcao-cientifica": { movie: { genre: 878 }, tv: { genre: 10765 } },
  guerra: { movie: { genre: 10752 }, tv: { genre: 10768 } },
  historia: {
    movie: { genre: 36 },
    // history, historical drama, period drama
    tv: { keywords: [282633, 192772, 15060] },
  },
  misterio: { movie: { genre: 9648 }, tv: { genre: 9648 } },
  musica: {
    movie: { genre: 10402 },
    // music, musical
    tv: { keywords: [283297, 4344] },
  },
  romance: { movie: { genre: 10749 }, tv: { keywords: [9840] } },
  suspense: {
    movie: { genre: 53 },
    // thriller, suspense
    tv: { keywords: [316362, 288394] },
  },
  terror: { movie: { genre: 27 }, tv: { keywords: [315058] } },
};

// Faixas de ano: intervalo de datas de lançamento (inclusive).
const DISCOVER_YEAR_RANGE: Record<
  DiscoverYearBand,
  { gte?: string; lte?: string }
> = {
  "2020s": { gte: "2020-01-01", lte: "2029-12-31" },
  "2010s": { gte: "2010-01-01", lte: "2019-12-31" },
  "2000s": { gte: "2000-01-01", lte: "2009-12-31" },
  before2000: { lte: "1999-12-31" },
};

// Nota mínima do Flomo (0 a 5 estrelas) -> nota do TMDB (0 a 10), com um piso
// de votos: sem ele, um título com um voto só aparece no topo. A nota mínima
// usa 100 votos e "Melhor nota" 200 (vale o maior dos dois quando juntos);
// "Mais votados" e "Popularidade" sem nota mínima não têm piso.
const DISCOVER_MIN_VOTES = 100;
const DISCOVER_MIN_VOTES_BY_RATING = 200;

const discoverRawSchema = z.looseObject({
  vote_count: z.number().nullish(),
  vote_average: z.number().nullish(),
});

// Grupos de palavras-chave dos gêneros escolhidos, para o tipo.
function keywordGroupsOf(
  query: DiscoverQuery,
  type: "movie" | "tv",
): (readonly number[])[] {
  return query.genres.flatMap((genre) => {
    const keywords = DISCOVER_GENRE_TMDB[genre][type].keywords;
    return keywords ? [keywords] : [];
  });
}

function discoverParams(
  query: DiscoverQuery,
  type: "movie" | "tv",
  country: string,
): Record<string, string | number | boolean> {
  const params: Record<string, string | number | boolean> = {
    sort_by: {
      votes: "vote_count.desc",
      rating: "vote_average.desc",
      popularity: "popularity.desc",
    }[query.sort],
  };
  const ids: number[] = [];
  for (const genre of query.genres) {
    const id = DISCOVER_GENRE_TMDB[genre][type].genre;
    if (id !== undefined) ids.push(id);
  }
  const keywordGroups = keywordGroupsOf(query, type);
  if (query.mediaType === "animes") {
    // Animes: Animação + origem Japão. Com o gênero Animação escolhido na
    // barra, o id repete e o Set tira a duplicata.
    ids.push(TMDB_GENRE_ANIMATION);
    params.with_origin_country = ANIME_COUNTRY;
  } else if (query.mediaType === "novelas") {
    params.with_origin_country = SOAP_OPERA_COUNTRIES.join("|");
  } else if (query.mediaType === "programas") {
    params.with_type = TMDB_PROGRAM_TYPE_IDS;
  } else if (query.mediaType === "documentarios") {
    // O `discover` não junta formato e gênero com OU: vale o gênero.
    ids.push(TMDB_GENRE_DOCUMENTARY);
  }
  if (ids.length > 0) params.with_genres = [...new Set(ids)].join(",");
  // O TMDB não combina "(a OU b) E (c OU d)": com um grupo, as alternativas
  // valem (OU); com dois, só a palavra-chave principal (a primeira) de cada.
  if (keywordGroups.length === 1) {
    params.with_keywords = keywordGroups[0].join("|");
  } else if (keywordGroups.length > 1) {
    params.with_keywords = keywordGroups.map((g) => g[0]).join(",");
  }
  if (query.providerId) {
    params.watch_region = country;
    params.with_watch_providers = query.providerId;
    params.with_watch_monetization_types = "flatrate";
  }
  const field = type === "movie" ? "primary_release" : "first_air";
  if (query.year !== undefined) {
    params[type === "movie" ? "primary_release_year" : "first_air_date_year"] =
      query.year;
  } else if (query.yearBand) {
    const range = DISCOVER_YEAR_RANGE[query.yearBand];
    if (range.gte) params[`${field}_date.gte`] = range.gte;
    if (range.lte) params[`${field}_date.lte`] = range.lte;
  }
  let minVotes = 0;
  if (query.minRating) {
    params["vote_average.gte"] = Number(query.minRating) * 2;
    minVotes = DISCOVER_MIN_VOTES;
  }
  if (query.maxRating) {
    params["vote_average.lte"] = Number(query.maxRating) * 2;
    minVotes = DISCOVER_MIN_VOTES;
  }
  if (query.sort === "rating") {
    minVotes = Math.max(minVotes, DISCOVER_MIN_VOTES_BY_RATING);
  }
  if (minVotes > 0) params["vote_count.gte"] = minVotes;
  return params;
}

// Resposta de `discover/*` com os valores de ordenação de cada item, para
// juntar filme e série na mesma página.
function mapDiscoverRanked(
  data: unknown,
  type: "movie" | "tv",
  sort: DiscoverQuery["sort"],
) {
  const raw = parse(searchResultSchema, data, `discover/${type}`);
  const items = raw.results
    .filter((result) => result.adult !== true)
    .flatMap((result) => {
      const item = mapListItem(result, type);
      if (item === null) return [];
      const extra = discoverRawSchema.safeParse(result);
      const votes = extra.success ? (extra.data.vote_count ?? 0) : 0;
      const average = extra.success ? (extra.data.vote_average ?? 0) : 0;
      const popularity =
        typeof result.popularity === "number" ? result.popularity : 0;
      const rank = { votes, rating: average, popularity }[sort];
      return [{ item, rank }];
    });
  const totalPages = Math.min(raw.total_pages, DISCOVER_MAX_PAGE);
  return {
    items,
    totalPages,
    // Só conta o que as páginas alcançáveis mostram (20 itens por página).
    totalResults: Math.min(raw.total_results, totalPages * 20),
  };
}

function seasonNumbersOf(details: unknown): number[] {
  return parse(tvSchema, details, "tv").seasons.map((s) => s.season_number);
}

// Idioma de reserva para o nome de episódio sem tradução.
const EPISODE_NAME_FALLBACK_LOCALE = "en-US";

// Sem tradução, o TMDB devolve um nome genérico ("Episódio 3", "Episode 3")
// no lugar do nome real; o site do TMDB mostra então o nome do idioma de
// reserva, e o Flomo faz o mesmo.
const PLACEHOLDER_EPISODE_NAME = /^(epis[óo]dio|episode)\s+\d+$/i;

function isPlaceholderEpisodeName(name: string | null): boolean {
  return name !== null && PLACEHOLDER_EPISODE_NAME.test(name.trim());
}

// Troca o nome genérico dos episódios pelo do idioma de reserva, quando
// este tem um nome de verdade. Só temporadas com nome genérico são buscadas
// de novo.
export function applyEpisodeNameFallback(
  title: ProviderTitle,
  fallbackSeasons: ProviderSeason[],
): ProviderTitle {
  const bySeason = new Map(fallbackSeasons.map((s) => [s.seasonNumber, s]));
  return {
    ...title,
    seasons: title.seasons.map((season) => {
      const fallback = bySeason.get(season.seasonNumber);
      if (!fallback) return season;
      const names = new Map(
        fallback.episodes.map((e) => [e.episodeNumber, e.name]),
      );
      return {
        ...season,
        episodes: season.episodes.map((episode) => {
          const name = names.get(episode.episodeNumber);
          return isPlaceholderEpisodeName(episode.name) &&
            name &&
            !isPlaceholderEpisodeName(name)
            ? { ...episode, name }
            : episode;
        }),
      };
    }),
  };
}

export function createTmdbProvider(client: TmdbClient): CatalogProvider {
  // Temporadas (com episódios) em lotes de até 20 por chamada, em paralelo,
  // sob o limite de concorrência do cliente.
  async function fetchSeasons(
    ref: CatalogRef,
    numbers: number[],
    locale: string,
  ): Promise<Record<string, unknown>> {
    const batches: number[][] = [];
    for (let i = 0; i < numbers.length; i += SEASONS_PER_REQUEST) {
      batches.push(numbers.slice(i, i + SEASONS_PER_REQUEST));
    }
    const responses = await Promise.all(
      batches.map((batch) =>
        client.get(`tv/${ref.externalId}`, {
          language: locale,
          append_to_response: batch.map((n) => `season/${n}`).join(","),
        }),
      ),
    );
    const appended: Record<string, unknown> = {};
    for (const response of responses) {
      if (response && typeof response === "object") {
        Object.assign(appended, response);
      }
    }
    return appended;
  }

  async function fetchTv(ref: CatalogRef, locale: string) {
    const details = await client.get(`tv/${ref.externalId}`, {
      language: locale,
      // A palavra-chave "telenovela" entra na categoria.
      append_to_response: "keywords",
    });
    if (details === null) return null;

    const appended = await fetchSeasons(ref, seasonNumbersOf(details), locale);
    const title = mapTv(details, appended, locale);
    if (locale === EPISODE_NAME_FALLBACK_LOCALE) return title;

    const untranslated = title.seasons
      .filter((s) => s.episodes.some((e) => isPlaceholderEpisodeName(e.name)))
      .map((s) => s.seasonNumber);
    if (untranslated.length === 0) return title;
    const fallback = await fetchSeasons(
      ref,
      untranslated,
      EPISODE_NAME_FALLBACK_LOCALE,
    );
    const fallbackSeasons = untranslated
      .map((n) => mapSeason(fallback[`season/${n}`]))
      .filter((season) => season !== null);
    return applyEpisodeNameFallback(title, fallbackSeasons);
  }

  return {
    async findByExternalId(source, id) {
      // `/find` por id do TheTVDB ou do IMDb (importação de histórico).
      const data = await client.get(`find/${encodeURIComponent(id)}`, {
        external_source: source,
      });
      if (data === null) return { movies: [], series: [], episodes: [] };
      return mapFind(data);
    },

    async search(query, page, locale, mediaType) {
      const data = await client.get(`search/${mediaType ?? "multi"}`, {
        query,
        page,
        language: locale,
        include_adult: false,
      });
      if (data === null) {
        throw new CatalogUnavailableError("Busca do TMDB indisponível.");
      }
      return mapSearch(data, mediaType);
    },

    async discover(query, country, locale) {
      // Novelas e programas só existem como série; os demais tipos sem filtro
      // de filme ou série, como os dois.
      const types: readonly ("movie" | "tv")[] =
        query.mediaType === "movie"
          ? ["movie"]
          : query.mediaType === "tv" ||
              query.mediaType === "novelas" ||
              query.mediaType === "programas"
            ? ["tv"]
            : ["movie", "tv"];
      const fetchRanked = async (
        type: "movie" | "tv",
        params: Record<string, string | number | boolean>,
      ) => {
        const data = await client.get(`discover/${type}`, {
          ...params,
          language: locale,
          include_adult: false,
          page: query.page,
        });
        if (data === null) {
          throw new CatalogUnavailableError("Descobrir do TMDB indisponível.");
        }
        return mapDiscoverRanked(data, type, query.sort);
      };
      const lists = await Promise.all(
        types.map(async (type) => {
          const params = discoverParams(query, type, country);
          const keywordGroups = keywordGroupsOf(query, type);
          if (query.mediaType !== "novelas") return fetchRanked(type, params);
          // Novelas: "Soap OU telenovela". Gênero e palavra-chave se somam (E)
          // no `discover`, então são duas consultas e a união (sem repetir).
          const genres = [TMDB_GENRE_SOAP, params.with_genres]
            .filter((g) => g !== undefined)
            .join(",");
          const branches = await Promise.all([
            fetchRanked(type, { ...params, with_genres: genres }),
            fetchRanked(type, {
              ...params,
              // Com gênero de série por palavra-chave, a telenovela soma (E)
              // à principal delas; as alternativas valem só no ramo do Soap.
              with_keywords:
                keywordGroups.length === 0
                  ? TMDB_KEYWORD_TELENOVELA
                  : [
                      TMDB_KEYWORD_TELENOVELA,
                      ...keywordGroups.map((g) => g[0]),
                    ].join(","),
            }),
          ]);
          const seen = new Set<string>();
          return {
            items: branches
              .flatMap((b) => b.items)
              .sort((a, b) => b.rank - a.rank)
              .filter(({ item }) => {
                if (seen.has(item.ref.externalId)) return false;
                seen.add(item.ref.externalId);
                return true;
              }),
            // A união é pelo menos tão grande quanto a maior das duas.
            totalPages: Math.max(...branches.map((b) => b.totalPages)),
            totalResults: Math.max(...branches.map((b) => b.totalResults)),
          };
        }),
      );
      return {
        page: query.page,
        totalPages: Math.max(...lists.map((l) => l.totalPages)),
        totalResults: lists.reduce((sum, l) => sum + l.totalResults, 0),
        // Filme e série na mesma página, na ordem pedida.
        items: lists
          .flatMap((l) => l.items)
          .sort((a, b) => b.rank - a.rank)
          .map(({ item }) => item),
      };
    },

    async fetchTitle(ref, locale) {
      if (ref.mediaType === "tv") return fetchTv(ref, locale);
      const data = await client.get(`movie/${ref.externalId}`, {
        language: locale,
      });
      return data === null ? null : mapMovie(data, locale);
    },

    async fetchShelf(query, country, locale, limit) {
      const params = { language: locale, include_adult: false };
      const fetchList = async (
        path: string,
        extra: Record<string, string | number | boolean>,
        mediaType: "movie" | "tv" | null,
      ) => {
        const data = await client.get(path, { ...params, ...extra });
        if (data === null) {
          throw new CatalogUnavailableError("Prateleira do TMDB indisponível.");
        }
        return mapShelf(data, mediaType, limit, path);
      };
      // Uma página do TMDB traz 20: lista maior lê também a segunda, sem repetir
      // título (a ordem pode mudar entre uma consulta e outra).
      const fetchLong = async (
        path: string,
        extra: Record<string, string | number | boolean>,
        mediaType: "movie" | "tv" | null,
      ) => {
        if (limit <= TMDB_PAGE_SIZE) return fetchList(path, extra, mediaType);
        const pages = await Promise.all([
          fetchList(path, extra, mediaType),
          fetchList(path, { ...extra, page: 2 }, mediaType),
        ]);
        const byRef = new Map(
          pages
            .flat()
            .map((i) => [`${i.ref.mediaType}-${i.ref.externalId}`, i]),
        );
        return [...byRef.values()].slice(0, limit);
      };

      if (query.kind === "trending") {
        // `trending/tv` e `trending/movie` não trazem `media_type` por item:
        // o tipo vem da consulta.
        return query.mediaType === "all"
          ? fetchLong("trending/all/week", {}, null)
          : fetchLong(`trending/${query.mediaType}/week`, {}, query.mediaType);
      }
      if (query.kind === "recommended") {
        return fetchList(
          `${query.mediaType}/${query.externalId}/recommendations`,
          {},
          query.mediaType,
        );
      }
      if (query.kind === "now_playing") {
        return fetchLong("movie/now_playing", { region: country }, "movie");
      }
      const discoverParams = (mediaType: "movie" | "tv") => ({
        path: `discover/${mediaType}`,
        extra: {
          watch_region: country,
          with_watch_providers: query.providerId,
          with_watch_monetization_types: "flatrate",
          sort_by: "popularity.desc",
        },
        mediaType,
      });
      if (query.mediaType === "novelas") {
        // Gênero e palavra-chave se somam (E) no `discover`; duas consultas
        // e a união dão "Soap OU telenovela".
        const { extra } = discoverParams("tv");
        const lists = await Promise.all(
          (
            [
              { with_genres: TMDB_GENRE_SOAP },
              { with_keywords: TMDB_KEYWORD_TELENOVELA },
            ] as Record<string, number>[]
          ).map(async (filter) => {
            const data = await client.get("discover/tv", {
              ...params,
              ...extra,
              with_origin_country: SOAP_OPERA_COUNTRIES.join("|"),
              ...filter,
            });
            if (data === null) {
              throw new CatalogUnavailableError(
                "Prateleira do TMDB indisponível.",
              );
            }
            return mapShelfRanked(data, "tv", "discover/tv");
          }),
        );
        const seen = new Set<string>();
        return lists
          .flat()
          .sort((a, b) => b.popularity - a.popularity)
          .filter(({ item }) => {
            if (seen.has(item.ref.externalId)) return false;
            seen.add(item.ref.externalId);
            return true;
          })
          .map(({ item }) => item)
          .slice(0, limit);
      }
      if (query.mediaType === "movie" || query.mediaType === "tv") {
        const { path, extra, mediaType } = discoverParams(query.mediaType);
        return fetchList(path, extra, mediaType);
      }
      // Filmes e séries juntos ("all", e "animes" com o filtro de anime):
      // ordena pela popularidade do TMDB, que vem no mesmo campo nos dois
      // tipos.
      const filter: Record<string, string | number> =
        query.mediaType === "animes"
          ? {
              with_genres: TMDB_GENRE_ANIMATION,
              with_origin_country: ANIME_COUNTRY,
            }
          : {};
      const lists = await Promise.all(
        (["movie", "tv"] as const).map(async (type) => {
          const { path, extra, mediaType } = discoverParams(type);
          const data = await client.get(path, {
            ...params,
            ...extra,
            ...filter,
          });
          if (data === null) {
            throw new CatalogUnavailableError(
              "Prateleira do TMDB indisponível.",
            );
          }
          return mapShelfRanked(data, mediaType, path);
        }),
      );
      return lists
        .flat()
        .sort((a, b) => b.popularity - a.popularity)
        .map(({ item }) => item)
        .slice(0, limit);
    },

    async fetchWatchProviders(ref, country) {
      const data = await client.get(
        `${ref.mediaType}/${ref.externalId}/watch/providers`,
      );
      return data === null ? null : mapWatchProviders(data, country);
    },

    async fetchCast(ref, episode) {
      const show = await client.get(
        `${ref.mediaType}/${ref.externalId}/credits`,
      );
      if (show === null) return null;
      if (ref.mediaType !== "tv") return mapCast(show);
      const credits = parse(creditsSchema, show, "credits");
      if (!episode) {
        // Página da série: o elenco de todas as temporadas, o da mais recente
        // na frente. Se o agregado falhar, fica só o da temporada recente.
        const aggregate = await client
          .get(`tv/${ref.externalId}/aggregate_credits`)
          .catch(() => null);
        return mapCast({
          cast: mergeSeriesCast(credits.cast, aggregate),
          guest_stars: [],
        });
      }
      // Episódio: só o elenco da temporada dele (e os convidados do episódio).
      // Sem créditos da temporada, cai no elenco recente da série.
      const season = await client.get(
        `tv/${ref.externalId}/season/${episode.seasonNumber}/credits`,
      );
      const regulars = season
        ? parse(creditsSchema, season, "credits").cast
        : credits.cast;
      const guests = await client.get(
        `tv/${ref.externalId}/season/${episode.seasonNumber}/episode/${episode.episodeNumber}/credits`,
      );
      // Episódio sem créditos no TMDB (comum em episódio novo): fica o elenco
      // da temporada, sem convidados.
      const { guest_stars } = guests
        ? parse(creditsSchema, guests, "credits")
        : { guest_stars: [] };
      return mapCast({ cast: regulars, guest_stars });
    },
  };
}
