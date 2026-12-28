import { describe, expect, it } from "vitest";
import {
  discoverHref,
  discoverInputOf,
  hasAnyFilter,
  hasGridFilters,
  parseDiscoverParams,
} from "./discover-url";

const now = new Date("2026-11-30T12:00:00Z");

describe("parseDiscoverParams", () => {
  it("sem parâmetros: padrão", () => {
    expect(parseDiscoverParams({}, now)).toEqual({
      media: "tudo",
      genres: [],
      providerId: undefined,
      yearBand: undefined,
      year: undefined,
      minRating: undefined,
      sort: "votes",
      page: 1,
    });
  });

  it("lê os filtros de listas fixas", () => {
    const s = parseDiscoverParams(
      {
        tipo: "series",
        genero: "drama,crime",
        servico: "8",
        decada: "2010s",
        nota: "3.5",
        ordem: "rating",
        pagina: "3",
      },
      now,
    );
    expect(s).toMatchObject({
      media: "series",
      genres: ["drama", "crime"],
      providerId: "8",
      yearBand: "2010s",
      minRating: "3.5",
      sort: "rating",
      page: 3,
    });
  });

  it("ignora valores fora das listas e limita gêneros a 2", () => {
    const s = parseDiscoverParams(
      {
        tipo: "documentarios",
        genero: "drama,xxx,drama,crime,terror",
        servico: "999",
        nota: "6",
        ordem: "x",
        pagina: "999",
      },
      now,
    );
    expect(s.media).toBe("tudo");
    expect(s.genres).toEqual(["drama", "crime"]);
    expect(s.providerId).toBeUndefined();
    expect(s.minRating).toBeUndefined();
    expect(s.sort).toBe("votes");
    expect(s.page).toBe(20);
  });

  it("ano exato válido; fora do intervalo ou com faixa é ignorado", () => {
    expect(parseDiscoverParams({ ano: "2015" }, now).year).toBe(2015);
    expect(parseDiscoverParams({ ano: "1800" }, now).year).toBeUndefined();
    expect(parseDiscoverParams({ ano: "2099" }, now).year).toBeUndefined();
    expect(parseDiscoverParams({ ano: "abc" }, now).year).toBeUndefined();
    const both = parseDiscoverParams({ ano: "2015", decada: "2020s" }, now);
    expect(both.yearBand).toBe("2020s");
    expect(both.year).toBeUndefined();
  });
});

describe("hasGridFilters / hasAnyFilter", () => {
  it("só o tipo mantém as prateleiras", () => {
    const s = parseDiscoverParams({ tipo: "filmes" }, now);
    expect(hasGridFilters(s)).toBe(false);
    expect(hasAnyFilter(s)).toBe(true);
    expect(hasAnyFilter(parseDiscoverParams({}, now))).toBe(false);
  });

  it("Novelas e Animes abrem direto a grade", () => {
    for (const tipo of ["novelas", "animes"]) {
      const s = parseDiscoverParams({ tipo }, now);
      expect(s.media).toBe(tipo);
      expect(hasGridFilters(s)).toBe(true);
      expect(hasAnyFilter(s)).toBe(true);
    }
  });

  it("qualquer outro filtro, ou ordem fora do padrão, abre a grade", () => {
    expect(hasGridFilters(parseDiscoverParams({ servico: "8" }, now))).toBe(
      true,
    );
    expect(
      hasGridFilters(parseDiscoverParams({ ordem: "popularity" }, now)),
    ).toBe(true);
  });
});

describe("discoverHref", () => {
  it("omite o que é padrão", () => {
    expect(discoverHref({})).toBe("/descobrir");
    expect(discoverHref({ media: "tudo", sort: "votes", page: 1 })).toBe(
      "/descobrir",
    );
  });

  it("monta e volta ao mesmo estado", () => {
    const state = parseDiscoverParams(
      { tipo: "series", genero: "drama,crime", ano: "2015", nota: "4" },
      now,
    );
    const href = discoverHref(state);
    expect(href).toBe(
      "/descobrir?tipo=series&genero=drama%2Ccrime&ano=2015&nota=4",
    );
    const params = Object.fromEntries(new URL(href, "http://x").searchParams);
    expect(parseDiscoverParams(params, now)).toEqual(state);
  });
});

describe("discoverInputOf", () => {
  it("Tudo não manda tipo ao catálogo", () => {
    expect(
      discoverInputOf(parseDiscoverParams({}, now)).mediaType,
    ).toBeUndefined();
    expect(
      discoverInputOf(parseDiscoverParams({ tipo: "filmes" }, now)).mediaType,
    ).toBe("movie");
    expect(
      discoverInputOf(parseDiscoverParams({ tipo: "novelas" }, now)).mediaType,
    ).toBe("novelas");
    expect(
      discoverInputOf(parseDiscoverParams({ tipo: "animes" }, now)).mediaType,
    ).toBe("animes");
  });

  it("tipo desconhecido vale Tudo e Novelas e Animes voltam na URL", () => {
    expect(parseDiscoverParams({ tipo: "tv" }, now).media).toBe("tudo");
    expect(discoverHref({ media: "novelas" })).toBe("/descobrir?tipo=novelas");
    expect(discoverHref({ media: "animes" })).toBe("/descobrir?tipo=animes");
    expect(discoverHref({ media: "tudo" })).toBe("/descobrir");
  });
});

describe("faixa de nota na URL", () => {
  it("lê mínimo e máximo e volta para o mesmo endereço", () => {
    const state = parseDiscoverParams({ nota: "3", notaMax: "4.5" });
    expect(state).toMatchObject({ minRating: "3", maxRating: "4.5" });
    expect(discoverHref(state)).toBe("/descobrir?nota=3&notaMax=4.5");
  });

  it("ignora extremos, valores fora da lista e faixa invertida", () => {
    expect(discoverHref(parseDiscoverParams({ nota: "0", notaMax: "5" }))).toBe(
      "/descobrir",
    );
    expect(parseDiscoverParams({ nota: "2.2", notaMax: "9" })).toMatchObject({
      minRating: undefined,
      maxRating: undefined,
    });
    expect(parseDiscoverParams({ nota: "4", notaMax: "2" })).toMatchObject({
      minRating: "4",
      maxRating: undefined,
    });
  });
});
