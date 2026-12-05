import { describe, expect, it } from "vitest";
import { CatalogUnavailableError } from "./ports";
import { suggestTitles } from "./suggest-titles";
import { fakeDeps, searchPage } from "./test-fakes";

describe("suggestTitles", () => {
  it("recusa menos de 2 letras sem chamar o provedor", async () => {
    const { deps, provider } = fakeDeps();
    for (const query of ["", " a ", "x"]) {
      expect(await suggestTitles(deps, { query })).toMatchObject({
        ok: false,
        error: { code: "INVALID_INPUT" },
      });
    }
    expect(provider.search).not.toHaveBeenCalled();
  });

  it("devolve só o que a lista mostra", async () => {
    const { deps } = fakeDeps({
      provider: {
        search: async (_q, _p, _l, mediaType) =>
          mediaType === "tv"
            ? searchPage()
            : { page: 1, totalPages: 1, totalResults: 0, items: [] },
      },
    });
    expect(await suggestTitles(deps, { query: "guerra" })).toEqual({
      ok: true,
      value: [
        {
          mediaType: "tv",
          externalId: "1399",
          title: "A Guerra dos Tronos",
          year: "2011",
          posterPath: null,
        },
      ],
    });
  });

  it("limita a 5 sugestões", async () => {
    const [first] = searchPage().items;
    const { deps } = fakeDeps({
      provider: {
        search: async () => ({
          page: 1,
          totalPages: 1,
          totalResults: 8,
          items: Array.from({ length: 8 }, (_, i) => ({
            ...first,
            ref: { mediaType: "movie" as const, externalId: String(i) },
          })),
        }),
      },
    });
    const result = await suggestTitles(deps, { query: "oito" });
    expect(result.ok && result.value).toHaveLength(5);
  });

  it("busca filmes e séries por tipo e mantém a ordem do TMDB entre títulos de mesmo grau", async () => {
    const [base] = searchPage().items;
    const item = (mediaType: "movie" | "tv", id: string) => ({
      ...base,
      ref: { mediaType, externalId: id },
    });
    const { deps } = fakeDeps({
      provider: {
        search: async (_q, _p, _l, mediaType) => ({
          page: 1,
          totalPages: 1,
          totalResults: 2,
          items:
            mediaType === "movie"
              ? [item("movie", "m1"), item("movie", "m2")]
              : [item("tv", "t1")],
        }),
      },
    });
    const result = await suggestTitles(deps, { query: "harr" });
    expect(result.ok && result.value.map((s) => s.externalId)).toEqual([
      "m1",
      "t1",
      "m2",
    ]);
  });

  it("falha quando só a busca de séries falha, sem lista pela metade", async () => {
    const [base] = searchPage().items;
    const { deps } = fakeDeps({
      provider: {
        search: async (_q, _p, _l, mediaType) => {
          if (mediaType === "tv") throw new CatalogUnavailableError("fora");
          return {
            page: 1,
            totalPages: 1,
            totalResults: 1,
            items: [{ ...base, ref: { mediaType: "movie", externalId: "m1" } }],
          };
        },
      },
    });
    expect(await suggestTitles(deps, { query: "harr" })).toMatchObject({
      ok: false,
      error: { code: "CATALOG_UNAVAILABLE" },
    });
  });

  it("põe antes o título mais próximo do termo, mesmo sendo uma série", async () => {
    const [base] = searchPage().items;
    const item = (mediaType: "movie" | "tv", id: string, title: string) => ({
      ...base,
      title,
      originalTitle: title,
      ref: { mediaType, externalId: id },
    });
    const { deps } = fakeDeps({
      provider: {
        search: async (_q, _p, _l, mediaType) => ({
          page: 1,
          totalPages: 1,
          totalResults: 2,
          items:
            mediaType === "movie"
              ? [
                  item("movie", "m1", "Lass Alone"),
                  item("movie", "m2", "The Last Lass"),
                ]
              : [item("tv", "t1", "Ted Lasso")],
        }),
      },
    });
    const result = await suggestTitles(deps, { query: "Ted Lass" });
    expect(result.ok && result.value.map((s) => s.externalId)).toEqual([
      "t1",
      "m1",
      "m2",
    ]);
  });

  it("entre títulos do mesmo grau, o mais popular vem antes; se algum item não tem popularidade, vale a ordem do TMDB", async () => {
    const [base] = searchPage().items;
    const item = (
      mediaType: "movie" | "tv",
      id: string,
      popularity?: number,
    ) => ({
      ...base,
      title: "Harry",
      originalTitle: "Harry",
      ref: { mediaType, externalId: id },
      ...(popularity === undefined ? {} : { popularity }),
    });
    const { deps } = fakeDeps({
      provider: {
        search: async (_q, _p, _l, mediaType) => ({
          page: 1,
          totalPages: 1,
          totalResults: 3,
          items:
            mediaType === "movie"
              ? [item("movie", "m1", 5), item("movie", "m2", 50)]
              : [item("tv", "t1", 20), item("tv", "t2", 1)],
        }),
      },
    });
    const result = await suggestTitles(deps, { query: "harry" });
    expect(result.ok && result.value.map((s) => s.externalId)).toEqual([
      "m2",
      "t1",
      "m1",
      "t2",
    ]);
  });

  it("com linha antiga do cache (sem popularidade) em uma das buscas, ignora a popularidade", async () => {
    const [base] = searchPage().items;
    const item = (
      mediaType: "movie" | "tv",
      id: string,
      popularity?: number,
    ) => ({
      ...base,
      title: "Harry",
      originalTitle: "Harry",
      ref: { mediaType, externalId: id },
      ...(popularity === undefined ? {} : { popularity }),
    });
    const { deps } = fakeDeps({
      provider: {
        search: async (_q, _p, _l, mediaType) => ({
          page: 1,
          totalPages: 1,
          totalResults: 2,
          items:
            mediaType === "movie"
              ? [item("movie", "m1"), item("movie", "m2")]
              : [item("tv", "t1", 90)],
        }),
      },
    });
    const result = await suggestTitles(deps, { query: "harry" });
    expect(result.ok && result.value.map((s) => s.externalId)).toEqual([
      "m1",
      "t1",
      "m2",
    ]);
  });
});
