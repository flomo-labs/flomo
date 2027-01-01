import type { DiscoverQuery, MediaType, ShelfQuery } from "@/contracts/catalog";
import type { TitleCategory } from "./categories";

export type { DiscoverQuery, MediaType, ShelfQuery };

// Idioma em que o catálogo é exibido. Título e idioma originais são
// guardados à parte (Plano v2, decisão 11).
export const CATALOG_LOCALE = "pt-BR";
// País de onde o Flomo mostra "onde assistir" (Brasil primeiro, Plano v2).
export const CATALOG_COUNTRY = "BR";

// Situação do título, independente do provedor (o adaptador traduz).
export const TITLE_STATUSES = [
  "planned",
  "in_production",
  "released",
  "returning",
  "ended",
  "canceled",
  "unknown",
] as const;
export type TitleStatus = (typeof TITLE_STATUSES)[number];

export type CatalogRef = { mediaType: MediaType; externalId: string };

export type SearchItem = {
  ref: CatalogRef;
  title: string;
  originalTitle: string;
  originalLanguage: string | null;
  releaseDate: string | null; // AAAA-MM-DD
  overview: string | null;
  posterPath: string | null;
  // Popularidade do provedor, só na busca. Opcional: linhas antigas do cache
  // não têm o campo.
  popularity?: number;
};

export type SearchPage = {
  page: number;
  totalPages: number;
  totalResults: number;
  items: SearchItem[];
};

// Título como o provedor entrega, já normalizado pelo adaptador e só com os
// campos que o Flomo usa.
export type ProviderEpisode = {
  episodeNumber: number;
  name: string | null;
  overview: string | null;
  airDate: string | null;
  runtime: number | null;
  stillPath: string | null;
};

export type ProviderSeason = {
  seasonNumber: number;
  name: string | null;
  overview: string | null;
  airDate: string | null;
  posterPath: string | null;
  episodes: ProviderEpisode[];
};

export type ProviderTitle = {
  ref: CatalogRef;
  originalTitle: string;
  originalLanguage: string | null;
  releaseDate: string | null;
  runtime: number | null; // minutos (séries: duração típica do episódio)
  status: TitleStatus;
  backdropPath: string | null;
  // Nota do público no provedor (0 a 10) e quantos votos a formam; nulos
  // quando o título ainda não tem voto.
  voteAverage: number | null;
  voteCount: number | null;
  translation: {
    locale: string;
    title: string;
    overview: string | null;
    posterPath: string | null;
  };
  genres: { externalId: string; name: string }[];
  category: TitleCategory;
  seasons: ProviderSeason[];
};

// Leitura do catálogo pelo Flomo (uuid próprio).
export type SeasonSummary = {
  id: string;
  seasonNumber: number;
  name: string | null;
  airDate: string | null;
  posterPath: string | null;
  episodeCount: number;
};

export type CatalogTitle = {
  id: string;
  mediaType: MediaType;
  title: string;
  originalTitle: string;
  originalLanguage: string | null;
  overview: string | null;
  releaseDate: string | null;
  runtime: number | null;
  status: TitleStatus;
  posterPath: string | null;
  backdropPath: string | null;
  // Nota do público no TMDB (0 a 10), à parte da nota do Flomo.
  tmdbRating: { average: number; count: number } | null;
  genres: string[];
  // Já com a correção de quem administra; nula se o título não foi
  // classificado.
  category: TitleCategory | null;
  seasons: SeasonSummary[];
};

export type CatalogEpisode = {
  id: string;
  episodeNumber: number;
  name: string | null;
  overview: string | null;
  airDate: string | null;
  runtime: number | null;
  // Caminho da imagem do episódio no CDN do TMDB; nulo quando não há.
  stillPath: string | null;
};

// Onde assistir num país (JustWatch, via TMDB). `link` é a página do título
// no TMDB com a lista completa; a atribuição ao JustWatch é obrigatória.
export type WatchProvider = {
  id: string;
  name: string;
  logoPath: string | null;
};

export type WatchProviders = {
  country: string;
  link: string | null;
  flatrate: WatchProvider[]; // assinatura
  free: WatchProvider[]; // grátis, com ou sem anúncios
  rent: WatchProvider[];
  buy: WatchProvider[];
};

// Pessoa do elenco (TMDB). `personId` é o id da pessoa no provedor e, com
// `character`, identifica o voto de personagem favorito (#614). `guest` marca
// quem aparece só como convidado do episódio.
export type CastMember = {
  personId: string;
  name: string;
  character: string | null;
  profilePath: string | null;
  guest: boolean;
};

// Quantos nomes do elenco fixo e dos convidados o catálogo guarda.
export const CAST_LIMIT = 30;
export const GUEST_CAST_LIMIT = 10;

// Prateleira da tela Descobrir: lista de referências (como os resultados de busca), sem
// uuid; cada prateleira mostra no máximo isto, salvo as maiores abaixo. 12 fecha as linhas da grade de
// pôsteres com 3, 4 e 6 colunas (ver `POSTER_GRID_CLASS`): se mudar as colunas,
// confira se o número continua múltiplo de todas.
export const SHELF_SIZE = 12;

// "Em alta", "Nos cinemas" e as listas de amigos, onde mais se explora (#1218).
// Também múltiplo de 3, 4 e 6.
export const BROWSE_SHELF_SIZE = 24;
// Título que já está no catálogo local, como as prateleiras agregadas do banco
// o devolvem.
export type CatalogShelfTitle = {
  titleId: string;
  name: string;
  posterPath: string;
  mediaType: MediaType;
};

// Quantos recomendados são guardados por título (uma página do provedor).
export const RECOMMENDED_SIZE = 20;
