import { describe, expect, it, vi } from "vitest";
import type { ImportItem } from "@/contracts/import";
import type { SearchItem } from "../catalog/types";
import { matchImportItems, normalizeTitle } from "./match";

const movieRef = (id: string) => ({
  mediaType: "movie" as const,
  externalId: id,
});
const tvRef = (id: string) => ({ mediaType: "tv" as const, externalId: id });
const none = { movies: [], series: [], episodes: [] };

function sItem(
  id: string,
  title: string,
  date: string,
  popularity: number,
): SearchItem {
  return {
    ref: movieRef(id),
    title,
    originalTitle: title,
    originalLanguage: "en",
    releaseDate: date,
    overview: null,
    posterPath: null,
    popularity,
  };
}

const movie = (over: Record<string, unknown> = {}): ImportItem =>
  ({
    kind: "movie",
    imdb: null,
    tvdb: null,
    title: "Filme Teste",
    year: null,
    releaseYear: null,
    watched: true,
    watchlist: false,
    watchedAt: null,
    precision: "unknown",
    halfStars: null,
    ...over,
  }) as ImportItem;

function deps(
  find: (s: string, id: string) => unknown = () => none,
  items: SearchItem[] = [],
) {
  return {
    provider: {
      findByExternalId: vi.fn(async (s: "tvdb_id" | "imdb_id", id: string) => ({
        ...none,
        ...(find(s, id) as object),
      })),
      search: vi.fn(async () => ({
        page: 1,
        totalPages: 1,
        totalResults: items.length,
        items,
      })),
    },
  };
}

describe("normalizeTitle", () => {
  it("ignora acento, caixa e pontuação", () => {
    expect(normalizeTitle("  Ação: O Filme! ")).toBe("acao o filme");
  });
});

describe("matchImportItems", () => {
  it("série por tvdb, com uma consulta só para vários episódios", async () => {
    const d = deps((_s, id) => (id === "10" ? { series: [tvRef("500")] } : {}));
    const ep = (n: number): ImportItem => ({
      kind: "episode",
      seriesTvdb: 10,
      seriesTitle: "S",
      episodeTvdb: null,
      season: 1,
      number: n,
      watchedAt: null,
      precision: "unknown",
      halfStars: null,
    });
    const r = await matchImportItems(d, [ep(1), ep(2)]);
    expect(r[1]).toEqual({
      status: "matched",
      kind: "episode",
      show: tvRef("500"),
      season: 1,
      number: 2,
    });
    expect(d.provider.findByExternalId).toHaveBeenCalledTimes(1);
  });

  it("episódio pelo id do episódio tem prioridade sobre temporada e número", async () => {
    const d = deps((_s, id) =>
      id === "77"
        ? { episodes: [{ show: tvRef("9"), season: 2, number: 3 }] }
        : {},
    );
    const [r] = await matchImportItems(d, [
      {
        kind: "episode",
        seriesTvdb: 10,
        seriesTitle: null,
        episodeTvdb: 77,
        season: 1,
        number: 1,
        watchedAt: null,
        precision: "unknown",
        halfStars: null,
      },
    ]);
    expect(r).toMatchObject({
      status: "matched",
      show: tvRef("9"),
      season: 2,
      number: 3,
    });
  });

  it("especial sem série é ignorado; episódio comum vai para a fila", async () => {
    const d = deps();
    const base = {
      kind: "episode" as const,
      seriesTvdb: 10,
      seriesTitle: null,
      episodeTvdb: null,
      number: 1,
      watchedAt: null,
      precision: "unknown" as const,
      halfStars: null,
    };
    const r = await matchImportItems(d, [
      { ...base, season: 0 },
      { ...base, season: 1 },
    ]);
    expect(r[0].status).toBe("skipped");
    expect(r[1]).toMatchObject({ status: "unmatched", reason: "no_match" });
  });

  it("filme por id do TMDB casa direto, sem consultar o provedor", async () => {
    const d = deps();
    const [r] = await matchImportItems(d, [movie({ tmdb: 42 })]);
    expect(r).toEqual({
      status: "matched",
      kind: "movie",
      ref: movieRef("42"),
      via: "tmdb",
    });
    expect(d.provider.findByExternalId).not.toHaveBeenCalled();
    expect(d.provider.search).not.toHaveBeenCalled();
  });

  it("filme por imdb", async () => {
    const d = deps((s) => (s === "imdb_id" ? { movies: [movieRef("1")] } : {}));
    const [r] = await matchImportItems(d, [movie({ imdb: "tt0000001" })]);
    expect(r).toEqual({
      status: "matched",
      kind: "movie",
      ref: movieRef("1"),
      via: "imdb",
    });
    expect(d.provider.search).not.toHaveBeenCalled();
  });

  it("filme só por nome, sem ano no arquivo: nunca casa sozinho", async () => {
    const d = deps(undefined, [
      sItem("1", "Filme Teste", "2010-01-01", 5),
      sItem("2", "Outro Filme", "2011-01-01", 50),
    ]);
    const [r] = await matchImportItems(d, [movie()]);
    expect(r).toMatchObject({ status: "unmatched", preselected: null });
    if (r.status === "unmatched")
      expect(r.candidates[0].ref).toEqual(movieRef("1"));
  });

  it("vários iguais sem data real vão para a fila sem nenhum pré-selecionado", async () => {
    const d = deps(undefined, [
      sItem("1", "Filme Teste", "1999-01-01", 5),
      sItem("2", "Filme Teste", "2015-01-01", 40),
    ]);
    const [r] = await matchImportItems(d, [movie()]);
    expect(r).toMatchObject({
      status: "unmatched",
      reason: "ambiguous",
      preselected: null,
    });
    if (r.status === "unmatched") expect(r.candidates).toHaveLength(2);
  });

  it("vários iguais: o ano de lançamento real desempata", async () => {
    const d = deps(undefined, [
      sItem("1", "Filme Teste", "1999-01-01", 5),
      sItem("2", "Filme Teste", "2015-01-01", 40),
    ]);
    const [r] = await matchImportItems(d, [movie({ releaseYear: 1999 })]);
    expect(r).toMatchObject({
      status: "matched",
      via: "name_year",
      ref: movieRef("1"),
    });
  });

  it("ano do arquivo diferente do catálogo não casa em silêncio", async () => {
    const d = deps(undefined, [sItem("1", "Filme Teste", "2010-01-01", 5)]);
    const [r] = await matchImportItems(d, [movie({ year: 2020 })]);
    expect(r).toMatchObject({
      status: "unmatched",
      reason: "no_match",
      preselected: null,
    });
  });

  it("título original igual e ano igual casa sozinho (nome traduzido diferente)", async () => {
    const d = deps(undefined, [
      {
        ...sItem("1", "A Chegada", "2016-11-10", 50),
        originalTitle: "Arrival",
      },
      sItem("2", "Arrival", "1996-01-01", 5),
    ]);
    const [r] = await matchImportItems(d, [
      movie({ title: "Arrival", year: 2016 }),
    ]);
    expect(r).toMatchObject({ status: "matched", ref: movieRef("1") });
  });

  it("homônimos: o ano do arquivo bate com um só, casa", async () => {
    const d = deps(undefined, [
      sItem("1", "Refilmagem", "1980-01-01", 5),
      sItem("2", "Refilmagem", "2015-01-01", 40),
    ]);
    const [r] = await matchImportItems(d, [
      movie({ title: "Refilmagem", year: 1980 }),
    ]);
    expect(r).toMatchObject({ status: "matched", ref: movieRef("1") });
  });

  it("homônimos: ano não bate com nenhum, revisão sem seleção e os de mesmo nome primeiro", async () => {
    const d = deps(undefined, [
      sItem("9", "Outro Famoso", "2020-01-01", 99),
      sItem("1", "Refilmagem", "1980-01-01", 5),
      sItem("2", "Refilmagem", "2015-01-01", 40),
    ]);
    const [r] = await matchImportItems(d, [
      movie({ title: "Refilmagem", year: 2001 }),
    ]);
    expect(r).toMatchObject({ status: "unmatched", preselected: null });
    if (r.status === "unmatched") {
      expect(r.candidates.map((c) => c.ref.externalId)).toEqual([
        "2",
        "1",
        "9",
      ]);
    }
  });

  it("homônimos: dois com o mesmo ano, revisão sem seleção", async () => {
    const d = deps(undefined, [
      sItem("1", "Refilmagem", "2015-01-01", 5),
      sItem("2", "Refilmagem", "2015-06-01", 40),
    ]);
    const [r] = await matchImportItems(d, [
      movie({ title: "Refilmagem", year: 2015 }),
    ]);
    expect(r).toMatchObject({
      status: "unmatched",
      reason: "ambiguous",
      preselected: null,
    });
  });

  it("título original igual com ano diferente nunca casa nem vem marcado", async () => {
    const d = deps(undefined, [
      {
        ...sItem("1", "A Chegada", "2016-11-10", 50),
        originalTitle: "Arrival",
      },
    ]);
    const [r] = await matchImportItems(d, [
      movie({ title: "Arrival", year: 2000 }),
    ]);
    expect(r).toMatchObject({ status: "unmatched", preselected: null });
  });

  it("série que o id não acha: uma busca pelo nome, sem escolher sozinha", async () => {
    const show = (id: string, title: string, date: string, popularity = 1) => ({
      ...sItem(id, title, date, popularity),
      ref: tvRef(id),
    });
    const d = deps(undefined, [
      show("1", "Outra Coisa", "2010-01-01", 9),
      show("2", "Série X", "1990-01-01", 5),
      show("3", "Série X", "2005-01-01"),
    ]);
    const ep = (n: number): ImportItem => ({
      kind: "episode",
      seriesTvdb: 10,
      seriesTitle: "Série X (2005)",
      episodeTvdb: null,
      season: 1,
      number: n,
      watchedAt: null,
      precision: "unknown",
      halfStars: null,
    });
    const r = await matchImportItems(d, [ep(1), ep(2), ep(3)]);
    expect(d.provider.search).toHaveBeenCalledTimes(1);
    expect(d.provider.search).toHaveBeenCalledWith(
      "Série X",
      1,
      expect.anything(),
      "tv",
    );
    for (const result of r) {
      expect(result).toMatchObject({
        status: "unmatched",
        reason: "ambiguous",
        preselected: null,
        candidates: [
          { ref: tvRef("3") },
          { ref: tvRef("2") },
          { ref: tvRef("1") },
        ],
      });
    }
  });

  it("não busca série sem nome, nem série sozinha sem estado", async () => {
    const d = deps();
    await matchImportItems(d, [
      { kind: "series", tvdb: 10, title: "Série X", state: null },
      {
        kind: "episode",
        seriesTvdb: 11,
        seriesTitle: null,
        episodeTvdb: null,
        season: 1,
        number: 1,
        watchedAt: null,
        precision: "unknown",
        halfStars: null,
      },
    ]);
    expect(d.provider.search).not.toHaveBeenCalled();
  });
});
