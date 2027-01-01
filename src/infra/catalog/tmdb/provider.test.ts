import { describe, expect, it, vi } from "vitest";
import { CatalogUnavailableError } from "@/domain/catalog/ports";
import type { TmdbClient } from "./client";
import {
  mapFind,
  createTmdbProvider,
  mapMovie,
  mapTv,
  mapSearch,
  mapShelf,
  mapCast,
  mergeSeriesCast,
  mapWatchProviders,
} from "./provider";

// Respostas no formato da API v3 do TMDB, reduzidas e com valores fictícios.

const SEARCH = {
  page: 1,
  total_pages: 3,
  total_results: 42,
  results: [
    {
      media_type: "tv",
      id: 1396,
      name: "Breaking Bad: A Química do Mal",
      original_name: "Breaking Bad",
      original_language: "en",
      first_air_date: "2008-01-20",
      overview: "",
      poster_path: "/bb.jpg",
      popularity: 1,
    },
    {
      media_type: "movie",
      id: 559969,
      title: "El Camino",
      original_title: "El Camino: A Breaking Bad Movie",
      original_language: "en",
      release_date: "",
      overview: "Sinopse.",
      poster_path: null,
    },
    { media_type: "person", id: 17419, name: "Bryan Cranston" },
    { media_type: "movie", id: "quebrado" },
  ],
};

const MOVIE = {
  id: 603,
  title: "Matrix",
  original_title: "The Matrix",
  original_language: "en",
  release_date: "1999-03-31",
  runtime: 136,
  status: "Released",
  overview: "Sinopse.",
  poster_path: "/matrix.jpg",
  backdrop_path: "/fundo.jpg",
  vote_average: 8.2063,
  vote_count: 25000,
  genres: [{ id: 28, name: "Ação" }],
  budget: 63000000,
};

function tvDetails(seasonNumbers: number[]) {
  return {
    id: 1399,
    name: "A Guerra dos Tronos",
    original_name: "Game of Thrones",
    original_language: "en",
    first_air_date: "2011-04-17",
    episode_run_time: [],
    status: "Ended",
    overview: "Sinopse.",
    poster_path: "/got.jpg",
    backdrop_path: null,
    genres: [{ id: 18, name: "Drama" }],
    seasons: seasonNumbers.map((n) => ({ season_number: n, episode_count: 1 })),
  };
}

function season(n: number) {
  return {
    season_number: n,
    name: `Temporada ${n}`,
    overview: "",
    air_date: "2011-04-17",
    poster_path: null,
    episodes: [
      {
        episode_number: 1,
        name: "Piloto",
        overview: "",
        air_date: "2011-04-17",
        runtime: 62,
        still_path: "/still1.jpg",
        crew: [],
      },
    ],
  };
}

describe("mapFind", () => {
  it("traduz filmes, séries e episódios achados por id externo", () => {
    expect(
      mapFind({
        movie_results: [{ id: 1 }],
        tv_results: [{ id: 2 }],
        tv_episode_results: [
          { show_id: 3, season_number: 1, episode_number: 4 },
        ],
      }),
    ).toEqual({
      movies: [{ mediaType: "movie", externalId: "1" }],
      series: [{ mediaType: "tv", externalId: "2" }],
      episodes: [
        { show: { mediaType: "tv", externalId: "3" }, season: 1, number: 4 },
      ],
    });
    expect(mapFind({})).toEqual({ movies: [], series: [], episodes: [] });
  });
});

describe("mapSearch", () => {
  it("traz filmes e séries com os campos usados e ignora pessoas e itens malformados", () => {
    expect(mapSearch(SEARCH)).toEqual({
      page: 1,
      totalPages: 3,
      totalResults: 42,
      items: [
        {
          ref: { mediaType: "tv", externalId: "1396" },
          title: "Breaking Bad: A Química do Mal",
          originalTitle: "Breaking Bad",
          originalLanguage: "en",
          releaseDate: "2008-01-20",
          overview: null,
          posterPath: "/bb.jpg",
          popularity: 1,
        },
        {
          ref: { mediaType: "movie", externalId: "559969" },
          title: "El Camino",
          originalTitle: "El Camino: A Breaking Bad Movie",
          originalLanguage: "en",
          releaseDate: null,
          overview: "Sinopse.",
          posterPath: null,
        },
      ],
    });
  });

  it("resposta fora do formato: indisponível", () => {
    expect(() => mapSearch({ erro: true })).toThrow(CatalogUnavailableError);
  });
});

describe("categoria", () => {
  it("reconhece novela pela palavra-chave telenovela", () => {
    const details = {
      ...tvDetails([]),
      origin_country: ["BR"],
      keywords: { results: [{ id: 199262 }] },
    };
    expect(mapTv(details, {}, "pt-BR").category).toBe("soap_opera");
  });

  it("separa programa de TV e documentário pelo formato e pelo gênero", () => {
    const talk = { ...tvDetails([]), type: "Talk Show" };
    expect(mapTv(talk, {}, "pt-BR").category).toBe("tv_show");
    const nature = {
      ...tvDetails([]),
      type: "Miniseries",
      genres: [{ id: 99, name: "Documentário" }],
    };
    expect(mapTv(nature, {}, "pt-BR").category).toBe("documentary");
  });
});

describe("mapMovie", () => {
  it("traduz o filme e o status", () => {
    expect(mapMovie(MOVIE, "pt-BR")).toEqual({
      ref: { mediaType: "movie", externalId: "603" },
      originalTitle: "The Matrix",
      originalLanguage: "en",
      releaseDate: "1999-03-31",
      runtime: 136,
      status: "released",
      backdropPath: "/fundo.jpg",
      voteAverage: 8.2,
      voteCount: 25000,
      translation: {
        locale: "pt-BR",
        title: "Matrix",
        overview: "Sinopse.",
        posterPath: "/matrix.jpg",
      },
      genres: [{ externalId: "28", name: "Ação" }],
      category: "movie",
      seasons: [],
    });
  });

  it("status desconhecido e duração zero viram unknown e null", () => {
    const movie = mapMovie(
      { ...MOVIE, status: "Algo novo", runtime: 0 },
      "pt-BR",
    );
    expect(movie.status).toBe("unknown");
    expect(movie.runtime).toBeNull();
  });

  it("sem voto (0 e 0), nota fora de 0 a 10 ou campo ausente: sem nota do TMDB", () => {
    for (const vote of [
      { vote_average: 0, vote_count: 0 },
      { vote_average: 11, vote_count: 5 },
      { vote_average: -1, vote_count: 5 },
      { vote_average: 7, vote_count: null },
      { vote_average: null, vote_count: 5 },
      {},
    ]) {
      const movie = mapMovie(
        { ...MOVIE, vote_average: undefined, vote_count: undefined, ...vote },
        "pt-BR",
      );
      expect([movie.voteAverage, movie.voteCount]).toEqual([null, null]);
    }
  });
});

describe("createTmdbProvider", () => {
  it("busca com idioma e sem conteúdo adulto", async () => {
    const get = vi.fn(async () => SEARCH);
    const provider = createTmdbProvider({ get });
    await provider.search("breaking bad", 2, "pt-BR");
    expect(get).toHaveBeenCalledWith("search/multi", {
      query: "breaking bad",
      page: 2,
      language: "pt-BR",
      include_adult: false,
    });
  });

  it("busca por tipo: usa search/movie ou search/tv e marca o tipo", async () => {
    const get = vi.fn(async () => ({
      page: 1,
      total_pages: 1,
      total_results: 2,
      results: [
        { id: 7, name: "Dark", original_name: "Dark" },
        { id: 0, name: "inválido" },
      ],
    }));
    const page = await createTmdbProvider({ get }).search(
      "dark",
      1,
      "pt-BR",
      "tv",
    );
    expect(get).toHaveBeenCalledWith("search/tv", {
      query: "dark",
      page: 1,
      language: "pt-BR",
      include_adult: false,
    });
    expect(page.items).toHaveLength(1);
    expect(page.items[0].ref).toEqual({ mediaType: "tv", externalId: "7" });
  });

  describe("discover", () => {
    const base = { sort: "votes" as const, genres: [], page: 1 };
    const list = (
      type: "movie" | "tv",
      id: number,
      votes: number,
      extra: Record<string, unknown> = {},
    ) => ({
      id,
      ...(type === "movie"
        ? { title: `F${id}`, original_title: `F${id}` }
        : { name: `S${id}`, original_name: `S${id}` }),
      vote_count: votes,
      vote_average: 7,
      popularity: votes / 10,
      poster_path: null,
      ...extra,
    });
    const page = (results: unknown[], totalPages = 3) => ({
      page: 1,
      total_pages: totalPages,
      total_results: results.length,
      results,
    });

    it("filmes: traduz gênero, serviço, faixa de ano, nota e ordenação", async () => {
      const get = vi.fn(async () => page([list("movie", 1, 10)]));
      await createTmdbProvider({ get }).discover(
        {
          ...base,
          mediaType: "movie",
          genres: ["acao", "terror"],
          providerId: "8",
          yearBand: "2010s",
          minRating: "3.5",
          sort: "votes",
        },
        "BR",
        "pt-BR",
      );
      expect(get).toHaveBeenCalledTimes(1);
      expect(get).toHaveBeenCalledWith("discover/movie", {
        sort_by: "vote_count.desc",
        with_genres: "28,27",
        watch_region: "BR",
        with_watch_providers: "8",
        with_watch_monetization_types: "flatrate",
        "primary_release_date.gte": "2010-01-01",
        "primary_release_date.lte": "2019-12-31",
        "vote_average.gte": 7,
        "vote_count.gte": 100,
        language: "pt-BR",
        include_adult: false,
        page: 1,
      });
    });

    it("faixa de nota: os dois limites, ou só o máximo, com piso de votos", async () => {
      const get = vi.fn<(path: string, params?: object) => Promise<unknown>>(
        async () => page([list("movie", 1, 10)]),
      );
      const provider = createTmdbProvider({ get });
      const query = { ...base, mediaType: "movie" as const };
      await provider.discover(
        { ...query, minRating: "1.5", maxRating: "4" },
        "BR",
        "pt-BR",
      );
      await provider.discover({ ...query, maxRating: "2.5" }, "BR", "pt-BR");
      expect(get.mock.calls[0][1]).toMatchObject({
        "vote_average.gte": 3,
        "vote_average.lte": 8,
        "vote_count.gte": 100,
      });
      expect(get.mock.calls[1][1]).toMatchObject({
        "vote_average.lte": 5,
        "vote_count.gte": 100,
      });
      expect(get.mock.calls[1][1]).not.toHaveProperty("vote_average.gte");
    });

    it("séries: ids de gênero de série, ano exato e piso de votos na melhor nota", async () => {
      const get = vi.fn(async () => page([list("tv", 2, 10)]));
      await createTmdbProvider({ get }).discover(
        {
          ...base,
          mediaType: "tv",
          genres: ["acao", "aventura"],
          year: 2015,
          sort: "rating",
          page: 2,
        },
        "BR",
        "pt-BR",
      );
      expect(get).toHaveBeenCalledWith("discover/tv", {
        sort_by: "vote_average.desc",
        with_genres: "10759",
        first_air_date_year: 2015,
        "vote_count.gte": 200,
        language: "pt-BR",
        include_adult: false,
        page: 2,
      });
    });

    it("antes de 2000 só tem data final", async () => {
      const get = vi.fn(async () => page([]));
      await createTmdbProvider({ get }).discover(
        { ...base, mediaType: "movie", yearBand: "before2000" },
        "BR",
        "pt-BR",
      );
      expect(get).toHaveBeenCalledWith(
        "discover/movie",
        expect.objectContaining({ "primary_release_date.lte": "1999-12-31" }),
      );
      const call = get.mock.calls[0] as unknown as [string, object];
      expect(call[1]).not.toHaveProperty("primary_release_date.gte");
    });

    it("gênero que série não tem no TMDB: usa palavra-chave (OU entre as alternativas)", async () => {
      const get = vi.fn(async () => page([list("tv", 1, 5)]));
      const result = await createTmdbProvider({ get }).discover(
        { ...base, mediaType: "tv", genres: ["terror"] },
        "BR",
        "pt-BR",
      );
      const tv = get.mock.calls[0] as unknown as [string, object];
      expect(tv[1]).toMatchObject({ with_keywords: "315058" });
      expect(tv[1]).not.toHaveProperty("with_genres");
      expect(result.items).toHaveLength(1);

      await createTmdbProvider({ get }).discover(
        { ...base, mediaType: "tv", genres: ["suspense"] },
        "BR",
        "pt-BR",
      );
      expect(get).toHaveBeenLastCalledWith(
        "discover/tv",
        expect.objectContaining({ with_keywords: "316362|288394" }),
      );
    });

    it("gênero por palavra-chave junto de gênero comum: os dois se somam (E)", async () => {
      const get = vi.fn(async () => page([]));
      await createTmdbProvider({ get }).discover(
        { ...base, mediaType: "tv", genres: ["terror", "drama"] },
        "BR",
        "pt-BR",
      );
      expect(get).toHaveBeenCalledWith(
        "discover/tv",
        expect.objectContaining({ with_genres: "18", with_keywords: "315058" }),
      );
    });

    it("dois gêneros por palavra-chave: só a principal de cada, com E", async () => {
      const get = vi.fn(async () => page([]));
      await createTmdbProvider({ get }).discover(
        { ...base, mediaType: "tv", genres: ["terror", "suspense"] },
        "BR",
        "pt-BR",
      );
      expect(get).toHaveBeenCalledWith(
        "discover/tv",
        expect.objectContaining({ with_keywords: "315058,316362" }),
      );
    });

    it("sem tipo: junta filmes e séries na ordem pedida, sem adulto, e limita as páginas", async () => {
      const get = vi.fn(async (path: string) =>
        path === "discover/movie"
          ? page(
              [list("movie", 1, 50), list("movie", 2, 5, { adult: true })],
              900,
            )
          : page([list("tv", 3, 80), list("tv", 4, 10)], 4),
      );
      const result = await createTmdbProvider({ get }).discover(
        base,
        "BR",
        "pt-BR",
      );
      expect(get).toHaveBeenCalledTimes(2);
      expect(result.items.map((i) => i.ref.externalId)).toEqual([
        "3",
        "1",
        "4",
      ]);
      expect(result.totalPages).toBe(20);
    });

    it("sem tipo e com gênero de palavra-chave: consulta filmes (gênero) e séries (palavra-chave)", async () => {
      const get = vi.fn(async () => page([list("movie", 1, 5)]));
      await createTmdbProvider({ get }).discover(
        { ...base, genres: ["terror"] },
        "BR",
        "pt-BR",
      );
      expect(get).toHaveBeenCalledWith(
        "discover/movie",
        expect.objectContaining({ with_genres: "27" }),
      );
      expect(get).toHaveBeenCalledWith(
        "discover/tv",
        expect.objectContaining({ with_keywords: "315058" }),
      );
    });

    it("novelas: só séries, Soap OU telenovela, países da lista, sem repetir", async () => {
      const get = vi.fn(
        async (_path: string, params?: Record<string, unknown>) =>
          params?.with_keywords
            ? page([list("tv", 1, 50), list("tv", 2, 20)], 2)
            : page([list("tv", 1, 50), list("tv", 3, 30)], 5),
      );
      const result = await createTmdbProvider({ get }).discover(
        { ...base, mediaType: "novelas", genres: ["drama"], providerId: "307" },
        "BR",
        "pt-BR",
      );
      expect(get).toHaveBeenCalledTimes(2);
      expect(get).toHaveBeenCalledWith(
        "discover/tv",
        expect.objectContaining({
          with_genres: "10766,18",
          with_origin_country: "BR|MX|AR|CO|CL|PE|VE|PT|ES",
          with_watch_providers: "307",
        }),
      );
      expect(get).toHaveBeenCalledWith(
        "discover/tv",
        expect.objectContaining({ with_genres: "18", with_keywords: 199262 }),
      );
      expect(result.items.map((i) => i.ref.externalId)).toEqual([
        "1",
        "3",
        "2",
      ]);
      expect(result.totalPages).toBe(5);
    });

    it("novelas com gênero de palavra-chave: Soap com a palavra-chave, e telenovela E a principal", async () => {
      const get = vi.fn(async () => page([]));
      await createTmdbProvider({ get }).discover(
        { ...base, mediaType: "novelas", genres: ["suspense"] },
        "BR",
        "pt-BR",
      );
      expect(get).toHaveBeenCalledWith(
        "discover/tv",
        expect.objectContaining({
          with_genres: "10766",
          with_keywords: "316362|288394",
        }),
      );
      expect(get).toHaveBeenCalledWith(
        "discover/tv",
        expect.objectContaining({ with_keywords: "199262,316362" }),
      );
    });

    it("novelas com dois gêneros por palavra-chave: telenovela E a principal de cada", async () => {
      const get = vi.fn(async () => page([]));
      await createTmdbProvider({ get }).discover(
        { ...base, mediaType: "novelas", genres: ["terror", "suspense"] },
        "BR",
        "pt-BR",
      );
      expect(get).toHaveBeenCalledWith(
        "discover/tv",
        expect.objectContaining({ with_keywords: "199262,315058,316362" }),
      );
    });

    it("animes: filmes e séries com Animação e origem Japão; o gênero Animação não duplica", async () => {
      const get = vi.fn(async (path: string) =>
        path === "discover/movie"
          ? page([list("movie", 1, 50)])
          : page([list("tv", 2, 80)]),
      );
      const result = await createTmdbProvider({ get }).discover(
        { ...base, mediaType: "animes", genres: ["animacao", "acao"] },
        "BR",
        "pt-BR",
      );
      expect(get).toHaveBeenCalledWith(
        "discover/movie",
        expect.objectContaining({
          with_genres: "16,28",
          with_origin_country: "JP",
        }),
      );
      expect(get).toHaveBeenCalledWith(
        "discover/tv",
        expect.objectContaining({
          with_genres: "16,10759",
          with_origin_country: "JP",
        }),
      );
      expect(result.items.map((i) => i.ref.externalId)).toEqual(["2", "1"]);
    });

    it("animes com gênero de palavra-chave: filmes por gênero, séries por palavra-chave", async () => {
      const get = vi.fn(async () => page([]));
      await createTmdbProvider({ get }).discover(
        { ...base, mediaType: "animes", genres: ["terror"] },
        "BR",
        "pt-BR",
      );
      expect(get).toHaveBeenCalledWith(
        "discover/movie",
        expect.objectContaining({ with_genres: "27,16" }),
      );
      expect(get).toHaveBeenCalledWith(
        "discover/tv",
        expect.objectContaining({ with_genres: "16", with_keywords: "315058" }),
      );
    });

    it("TMDB fora do ar: indisponível", async () => {
      const provider = createTmdbProvider({ get: vi.fn(async () => null) });
      await expect(provider.discover(base, "BR", "pt-BR")).rejects.toThrow(
        CatalogUnavailableError,
      );
    });
  });

  it("filme inexistente: null", async () => {
    const provider = createTmdbProvider({ get: vi.fn(async () => null) });
    await expect(
      provider.fetchTitle({ mediaType: "movie", externalId: "1" }, "pt-BR"),
    ).resolves.toBeNull();
  });

  it("série: traz as temporadas em lotes de 20 com append_to_response", async () => {
    const numbers = Array.from({ length: 23 }, (_, i) => i); // 0 (especiais) a 22
    const get = vi.fn<TmdbClient["get"]>(async (_path, params = {}) => {
      const appended = params.append_to_response;
      if (!appended) return tvDetails(numbers);
      const response: Record<string, unknown> = tvDetails(numbers);
      for (const key of String(appended).split(",")) {
        response[key] = season(Number(key.split("/")[1]));
      }
      return response;
    });

    const title = await createTmdbProvider({ get }).fetchTitle(
      { mediaType: "tv", externalId: "1399" },
      "pt-BR",
    );

    expect(get).toHaveBeenCalledTimes(3);
    const appends = get.mock.calls
      .map(([, params]) => params?.append_to_response)
      .filter((value) => String(value).startsWith("season/"))
      .map((value) => String(value).split(",").length);
    expect(appends).toEqual([20, 3]);
    expect(title?.status).toBe("ended");
    expect(title?.runtime).toBeNull();
    expect(title?.seasons.map((s) => s.seasonNumber)).toEqual(numbers);
    expect(title?.seasons[1]).toEqual({
      seasonNumber: 1,
      name: "Temporada 1",
      overview: null,
      airDate: "2011-04-17",
      posterPath: null,
      episodes: [
        {
          episodeNumber: 1,
          name: "Piloto",
          overview: null,
          airDate: "2011-04-17",
          runtime: 62,
          stillPath: "/still1.jpg",
        },
      ],
    });
  });

  it("série: descarta temporada ou episódio malformado e número repetido", async () => {
    const get = vi.fn<TmdbClient["get"]>(async (_path, params = {}) => {
      if (!params.append_to_response) return tvDetails([1, 2]);
      const good = season(1);
      good.episodes.push(
        { ...good.episodes[0], name: "Repetido" },
        { ...good.episodes[0], episode_number: null as unknown as number },
      );
      return {
        ...tvDetails([1, 2]),
        "season/1": good,
        "season/2": { season_number: "dois" },
      };
    });
    const title = await createTmdbProvider({ get }).fetchTitle(
      { mediaType: "tv", externalId: "1399" },
      "pt-BR",
    );
    expect(title?.seasons).toHaveLength(1);
    expect(title?.seasons[0].episodes).toEqual([
      expect.objectContaining({ episodeNumber: 1, name: "Repetido" }),
    ]);
  });

  it("série: nome genérico do idioma vira o nome do idioma de reserva", async () => {
    const get = vi.fn<TmdbClient["get"]>(async (_path, params = {}) => {
      if (!params.append_to_response) return tvDetails([1, 2]);
      const en = params.language === "en-US";
      const build = (n: number, names: string[]) => ({
        ...season(n),
        episodes: names.map((name, i) => ({
          ...season(n).episodes[0],
          episode_number: i + 1,
          name,
        })),
      });
      return {
        ...tvDetails([1, 2]),
        "season/1": build(
          1,
          en ? ["Real", "Outro"] : ["Episódio 1", "Já certo"],
        ),
        "season/2": build(2, ["Traduzido"]),
      };
    });
    const title = await createTmdbProvider({ get }).fetchTitle(
      { mediaType: "tv", externalId: "1" },
      "pt-BR",
    );
    expect(title?.seasons[0].episodes.map((e) => e.name)).toEqual([
      "Real",
      "Já certo",
    ]);
    expect(title?.seasons[1].episodes[0].name).toBe("Traduzido");
    // Só a temporada com nome genérico é buscada de novo.
    const fallbackCall = get.mock.calls.find(
      ([, p]) => p?.language === "en-US",
    );
    expect(fallbackCall?.[1]?.append_to_response).toBe("season/1");
  });

  it("série: sem nome real no idioma de reserva, mantém o genérico", async () => {
    const get = vi.fn<TmdbClient["get"]>(async (_path, params = {}) =>
      params.append_to_response
        ? {
            ...tvDetails([1]),
            "season/1": {
              ...season(1),
              episodes: [{ ...season(1).episodes[0], name: "Episódio 1" }],
            },
          }
        : tvDetails([1]),
    );
    const title = await createTmdbProvider({ get }).fetchTitle(
      { mediaType: "tv", externalId: "1" },
      "pt-BR",
    );
    expect(title?.seasons[0].episodes[0].name).toBe("Episódio 1");
  });

  it("série inexistente: null, sem buscar temporadas", async () => {
    const get = vi.fn(async () => null);
    const provider = createTmdbProvider({ get });
    await expect(
      provider.fetchTitle({ mediaType: "tv", externalId: "1" }, "pt-BR"),
    ).resolves.toBeNull();
    expect(get).toHaveBeenCalledOnce();
  });
});

describe("mapWatchProviders", () => {
  const RESPONSE = {
    id: 603,
    results: {
      BR: {
        link: "https://www.themoviedb.org/movie/603-the-matrix/watch?locale=BR",
        flatrate: [
          {
            logo_path: "/b.jpg",
            provider_id: 2,
            provider_name: "B",
            display_priority: 5,
          },
          {
            logo_path: "/a.jpg",
            provider_id: 1,
            provider_name: "A",
            display_priority: 1,
          },
          { provider_id: "quebrado" },
        ],
        ads: [
          {
            logo_path: null,
            provider_id: 3,
            provider_name: "C",
            display_priority: 2,
          },
        ],
        rent: [{ logo_path: "/d.jpg", provider_id: 4, provider_name: "D" }],
      },
      US: {
        flatrate: [{ provider_id: 9, provider_name: "Z", logo_path: "/z.jpg" }],
      },
    },
  };

  it("usa só o país pedido, ordena por prioridade e ignora itens malformados", () => {
    expect(mapWatchProviders(RESPONSE, "BR")).toEqual({
      country: "BR",
      link: "https://www.themoviedb.org/movie/603-the-matrix/watch?locale=BR",
      flatrate: [
        { id: "1", name: "A", logoPath: "/a.jpg" },
        { id: "2", name: "B", logoPath: "/b.jpg" },
      ],
      free: [{ id: "3", name: "C", logoPath: null }],
      rent: [{ id: "4", name: "D", logoPath: "/d.jpg" }],
      buy: [],
    });
  });

  it("serviço repetido em free e ads aparece uma vez", () => {
    const item = { logo_path: "/c.jpg", provider_id: 3, provider_name: "C" };
    const data = { results: { BR: { free: [item], ads: [item] } } };
    expect(mapWatchProviders(data, "BR").free).toHaveLength(1);
  });

  it("país sem oferta: listas vazias e sem link", () => {
    expect(mapWatchProviders({ id: 1, results: {} }, "BR")).toEqual({
      country: "BR",
      link: null,
      flatrate: [],
      free: [],
      rent: [],
      buy: [],
    });
  });

  it("descarta link que não seja do TMDB", () => {
    const data = { results: { BR: { link: "https://evil.example/x" } } };
    expect(mapWatchProviders(data, "BR").link).toBeNull();
    const js = { results: { BR: { link: "javascript:alert(1)" } } };
    expect(mapWatchProviders(js, "BR").link).toBeNull();
  });

  it("resposta fora do formato: indisponível", () => {
    expect(() => mapWatchProviders("x", "BR")).toThrow(CatalogUnavailableError);
  });
});

describe("fetchWatchProviders", () => {
  it("chama o endpoint do tipo certo; 404 vira null", async () => {
    const get = vi.fn(async (path: string) =>
      path.startsWith("tv/") ? { id: 1, results: {} } : null,
    );
    const provider = createTmdbProvider({ get });
    expect(
      await provider.fetchWatchProviders(
        { mediaType: "tv", externalId: "1" },
        "BR",
      ),
    ).toMatchObject({ country: "BR" });
    expect(get).toHaveBeenCalledWith("tv/1/watch/providers");
    expect(
      await provider.fetchWatchProviders(
        { mediaType: "movie", externalId: "2" },
        "BR",
      ),
    ).toBeNull();
  });
});

describe("mapCast", () => {
  it("elenco fixo primeiro, convidados sem repetir e itens ruins ignorados", () => {
    const cast = mapCast({
      cast: [
        { id: 1, name: "Ana", character: "Clara", profile_path: "/a.jpg" },
        { id: "quebrado" },
        { id: 2, name: "Beto", character: "", profile_path: null },
      ],
      guest_stars: [
        { id: 2, name: "Beto", character: "Davi" },
        { id: 3, name: "Cris", character: "Elisa" },
      ],
    });
    expect(cast.map((m) => [m.personId, m.guest])).toEqual([
      ["1", false],
      ["2", false],
      ["3", true],
    ]);
    expect(cast[1]).toMatchObject({ character: null, profilePath: null });
  });

  it("resposta fora do formato derruba com CatalogUnavailableError", () => {
    expect(() => mapCast("x")).toThrow(CatalogUnavailableError);
  });
});

describe("mergeSeriesCast", () => {
  it("elenco recente na frente; os de temporadas antigas depois, por episódios", () => {
    const latest = [{ id: 1, name: "Ana", character: "Clara" }];
    const aggregate = {
      cast: [
        {
          id: 1,
          name: "Ana",
          total_episode_count: 50,
          roles: [{ character: "Clara", episode_count: 50 }],
        },
        {
          id: 2,
          name: "Beto",
          total_episode_count: 5,
          roles: [
            { character: "Davi", episode_count: 1 },
            { character: "Davi jovem", episode_count: 4 },
          ],
        },
        {
          id: 3,
          name: "Cris",
          total_episode_count: 20,
          roles: [{ character: "", episode_count: 20 }],
        },
        { id: "quebrado" },
      ],
    };
    const merged = mapCast({ cast: mergeSeriesCast(latest, aggregate) });
    expect(merged.map((m) => [m.personId, m.character])).toEqual([
      ["1", "Clara"],
      ["3", null],
      ["2", "Davi jovem"],
    ]);
  });

  it("agregado inválido deixa só o elenco recente", () => {
    expect(mergeSeriesCast([{ id: 1, name: "Ana" }], "x")).toHaveLength(1);
  });
});

describe("fetchCast", () => {
  it("série: créditos da série; com episódio, soma os convidados; episódio usa o elenco da temporada, com queda para o da série; 404 da série vira null", async () => {
    const get = vi.fn(async (path: string) => {
      if (path === "tv/1/credits")
        return { cast: [{ id: 1, name: "Ana", character: "Clara" }] };
      if (path === "tv/1/aggregate_credits")
        return {
          cast: [
            {
              id: 7,
              name: "Antigo",
              total_episode_count: 9,
              roles: [{ character: "Velho", episode_count: 9 }],
            },
          ],
        };
      if (path === "tv/1/season/2/credits")
        return { cast: [{ id: 5, name: "Da Temporada", character: "T2" }] };
      if (path === "tv/1/season/2/episode/5/credits")
        return { guest_stars: [{ id: 9, name: "Gil", character: "X" }] };
      return null;
    });
    const provider = createTmdbProvider({ get });
    const ref = { mediaType: "tv" as const, externalId: "1" };
    expect((await provider.fetchCast(ref))?.map((m) => m.personId)).toEqual([
      "1",
      "7",
    ]);
    const withGuest = await provider.fetchCast(ref, {
      seasonNumber: 2,
      episodeNumber: 5,
    });
    // Episódio: só o elenco da temporada 2 + convidados (sem os de outras).
    expect(withGuest?.map((m) => m.personId)).toEqual(["5", "9"]);
    expect(withGuest?.map((m) => m.guest)).toEqual([false, true]);
    const noEpisodeCredits = await provider.fetchCast(ref, {
      seasonNumber: 9,
      episodeNumber: 9,
    });
    // Sem créditos da temporada nem do episódio: o elenco recente da série.
    expect(noEpisodeCredits?.map((m) => m.personId)).toEqual(["1"]);
    expect(
      await provider.fetchCast({ mediaType: "movie", externalId: "2" }),
    ).toBeNull();
  });
});

describe("mapShelf", () => {
  const item = (id: number, extra: Record<string, unknown> = {}) => ({
    id,
    title: `Filme ${id}`,
    original_title: `Movie ${id}`,
    original_language: "en",
    release_date: "2024-01-01",
    overview: "",
    poster_path: `/p${id}.jpg`,
    ...extra,
  });
  const page = (results: unknown[]) => ({
    page: 1,
    total_pages: 1,
    total_results: results.length,
    results,
  });

  it("usa o tipo da consulta quando o item não traz media_type", () => {
    const items = mapShelf(page([item(1), item(2)]), "movie", 10, "x");
    expect(items.map((i) => i.ref)).toEqual([
      { mediaType: "movie", externalId: "1" },
      { mediaType: "movie", externalId: "2" },
    ]);
  });

  it("trending: respeita media_type de cada item e ignora pessoas", () => {
    const tv = {
      media_type: "tv",
      id: 9,
      name: "Série",
      original_name: "Show",
      poster_path: "/s.jpg",
    };
    const data = page([
      { ...item(1), media_type: "movie" },
      tv,
      { media_type: "person", id: 5, name: "Alguém", poster_path: "/x.jpg" },
    ]);
    expect(mapShelf(data, null, 10, "x").map((i) => i.ref.mediaType)).toEqual([
      "movie",
      "tv",
    ]);
  });

  it("adult nulo ou ausente não derruba a prateleira", () => {
    const data = page([item(1, { adult: null }), item(2)]);
    expect(mapShelf(data, "movie", 10, "x")).toHaveLength(2);
  });

  it("descarta conteúdo adulto e itens sem pôster, e corta no limite", () => {
    const data = page([
      item(1, { adult: true }),
      item(2, { poster_path: null }),
      item(3),
      item(4),
      item(5),
    ]);
    const items = mapShelf(data, "movie", 2, "x");
    expect(items.map((i) => i.ref.externalId)).toEqual(["3", "4"]);
  });

  it("resposta fora do formato: indisponível", () => {
    expect(() => mapShelf({ erro: 1 }, "movie", 10, "x")).toThrow(
      CatalogUnavailableError,
    );
  });
});

describe("fetchShelf", () => {
  const results = { page: 1, total_pages: 1, total_results: 0, results: [] };

  it("em alta por tipo usa trending/movie e trending/tv", async () => {
    const get = vi.fn(async () => results);
    const provider = createTmdbProvider({ get });
    for (const mediaType of ["movie", "tv"] as const) {
      await provider.fetchShelf(
        { kind: "trending", mediaType },
        "BR",
        "pt-BR",
        10,
      );
    }
    expect(get).toHaveBeenNthCalledWith(1, "trending/movie/week", {
      language: "pt-BR",
      include_adult: false,
    });
    expect(get).toHaveBeenNthCalledWith(2, "trending/tv/week", {
      language: "pt-BR",
      include_adult: false,
    });
  });

  it("recomendados: endpoint do título e o tipo da consulta", async () => {
    const get = vi.fn(async () => ({
      page: 1,
      total_pages: 1,
      total_results: 1,
      results: [
        { id: 7, name: "Série", original_name: "Show", poster_path: "/p.jpg" },
      ],
    }));
    const provider = createTmdbProvider({ get });
    const items = await provider.fetchShelf(
      { kind: "recommended", mediaType: "tv", externalId: "42" },
      "BR",
      "pt-BR",
      20,
    );
    expect(get).toHaveBeenCalledWith("tv/42/recommendations", {
      language: "pt-BR",
      include_adult: false,
    });
    expect(items.map((i) => i.ref)).toEqual([
      { mediaType: "tv", externalId: "7" },
    ]);
  });

  it("lista maior que uma página lê a segunda, sem repetir título", async () => {
    const movie = (id: number) => ({
      id,
      title: `Filme ${id}`,
      original_title: `Movie ${id}`,
      original_language: "en",
      release_date: "2024-01-01",
      overview: "",
      poster_path: `/p${id}.jpg`,
    });
    const get = vi.fn(async (_path: string, params?: object) => {
      // A segunda página repete os dois últimos da primeira.
      const first = params && "page" in params ? 19 : 1;
      return {
        page: 1,
        total_pages: 2,
        total_results: 40,
        results: Array.from({ length: 20 }, (_, i) => movie(first + i)),
      };
    });
    const items = await createTmdbProvider({ get }).fetchShelf(
      { kind: "now_playing", mediaType: "movie" },
      "BR",
      "pt-BR",
      24,
    );
    expect(get).toHaveBeenCalledTimes(2);
    expect(items.map((i) => i.ref.externalId)).toEqual(
      Array.from({ length: 24 }, (_, i) => String(i + 1)),
    );
  });

  it("monta a consulta de cada prateleira", async () => {
    const get = vi.fn(async () => results);
    const provider = createTmdbProvider({ get });
    await provider.fetchShelf(
      { kind: "trending", mediaType: "all" },
      "BR",
      "pt-BR",
      10,
    );
    await provider.fetchShelf(
      { kind: "now_playing", mediaType: "all" },
      "BR",
      "pt-BR",
      10,
    );
    await provider.fetchShelf(
      { kind: "provider", mediaType: "tv", providerId: "8" },
      "BR",
      "pt-BR",
      10,
    );
    expect(get).toHaveBeenNthCalledWith(1, "trending/all/week", {
      language: "pt-BR",
      include_adult: false,
    });
    expect(get).toHaveBeenNthCalledWith(2, "movie/now_playing", {
      language: "pt-BR",
      include_adult: false,
      region: "BR",
    });
    expect(get).toHaveBeenNthCalledWith(3, "discover/tv", {
      language: "pt-BR",
      include_adult: false,
      watch_region: "BR",
      with_watch_providers: "8",
      with_watch_monetization_types: "flatrate",
      sort_by: "popularity.desc",
    });
  });

  it("novelas no serviço: une Soap e telenovela só nos países seguros, sem repetidos", async () => {
    const tv = (id: number, popularity: number) => ({
      id,
      name: `N${id}`,
      original_name: `N${id}`,
      poster_path: `/n${id}.jpg`,
      popularity,
    });
    const get = vi.fn(
      async (_path: string, params?: Record<string, unknown>) => ({
        ...results,
        results:
          params?.with_genres !== undefined
            ? [tv(1, 5), tv(2, 50)]
            : [tv(3, 20), tv(2, 50)],
      }),
    );
    const provider = createTmdbProvider({ get });
    const items = await provider.fetchShelf(
      { kind: "provider", mediaType: "novelas", providerId: "8" },
      "BR",
      "pt-BR",
      10,
    );
    expect(items.map((i) => i.ref.externalId)).toEqual(["2", "3", "1"]);
    const countries = "BR|MX|AR|CO|CL|PE|VE|PT|ES";
    expect(get).toHaveBeenCalledWith("discover/tv", {
      language: "pt-BR",
      include_adult: false,
      watch_region: "BR",
      with_watch_providers: "8",
      with_watch_monetization_types: "flatrate",
      with_origin_country: countries,
      sort_by: "popularity.desc",
      with_genres: 10766,
    });
    expect(get).toHaveBeenCalledWith("discover/tv", {
      language: "pt-BR",
      include_adult: false,
      watch_region: "BR",
      with_watch_providers: "8",
      with_watch_monetization_types: "flatrate",
      with_origin_country: countries,
      sort_by: "popularity.desc",
      with_keywords: 199262,
    });
  });

  it("novelas: falha se o TMDB não responde", async () => {
    const provider = createTmdbProvider({ get: vi.fn(async () => null) });
    await expect(
      provider.fetchShelf(
        { kind: "provider", mediaType: "novelas", providerId: "8" },
        "BR",
        "pt-BR",
        10,
      ),
    ).rejects.toThrow(CatalogUnavailableError);
  });

  it("animes no serviço: séries e filmes de Animação do Japão, por popularidade", async () => {
    const get = vi.fn(async (path: string) => ({
      ...results,
      results:
        path === "discover/movie"
          ? [
              {
                id: 1,
                title: "F1",
                original_title: "M1",
                poster_path: "/m1.jpg",
                popularity: 40,
              },
            ]
          : [
              {
                id: 7,
                name: "S7",
                original_name: "T7",
                poster_path: "/t7.jpg",
                popularity: 90,
              },
              {
                id: 8,
                name: "S8",
                original_name: "T8",
                poster_path: "/t8.jpg",
                popularity: 10,
              },
            ],
    }));
    const provider = createTmdbProvider({ get });
    const items = await provider.fetchShelf(
      { kind: "provider", mediaType: "animes", providerId: "8" },
      "BR",
      "pt-BR",
      10,
    );
    expect(items.map((i) => `${i.ref.mediaType}${i.ref.externalId}`)).toEqual([
      "tv7",
      "movie1",
      "tv8",
    ]);
    for (const path of ["discover/movie", "discover/tv"]) {
      expect(get).toHaveBeenCalledWith(path, {
        language: "pt-BR",
        include_adult: false,
        watch_region: "BR",
        with_watch_providers: "8",
        with_watch_monetization_types: "flatrate",
        sort_by: "popularity.desc",
        with_genres: 16,
        with_origin_country: "JP",
      });
    }
  });

  it("animes: falha se o TMDB não responde", async () => {
    const provider = createTmdbProvider({ get: vi.fn(async () => null) });
    await expect(
      provider.fetchShelf(
        { kind: "provider", mediaType: "animes", providerId: "8" },
        "BR",
        "pt-BR",
        10,
      ),
    ).rejects.toThrow(CatalogUnavailableError);
  });

  it("serviço com filmes e séries (all) ordena pela popularidade do TMDB", async () => {
    const movie = (id: number, popularity: number) => ({
      id,
      title: `F${id}`,
      original_title: `M${id}`,
      poster_path: `/m${id}.jpg`,
      popularity,
    });
    const show = (id: number, popularity: number) => ({
      id,
      name: `S${id}`,
      original_name: `T${id}`,
      poster_path: `/t${id}.jpg`,
      popularity,
    });
    const get = vi.fn(async (path: string) => ({
      ...results,
      results:
        path === "discover/movie"
          ? [movie(1, 50), movie(2, 10)]
          : [show(7, 30), show(8, 80)],
    }));
    const provider = createTmdbProvider({ get });
    const items = await provider.fetchShelf(
      { kind: "provider", mediaType: "all", providerId: "8" },
      "BR",
      "pt-BR",
      3,
    );
    expect(items.map((i) => `${i.ref.mediaType}${i.ref.externalId}`)).toEqual([
      "tv8",
      "movie1",
      "tv7",
    ]);
  });

  it("404 vira indisponível", async () => {
    const provider = createTmdbProvider({ get: vi.fn(async () => null) });
    await expect(
      provider.fetchShelf(
        { kind: "trending", mediaType: "all" },
        "BR",
        "pt-BR",
        10,
      ),
    ).rejects.toThrow(CatalogUnavailableError);
  });
});
