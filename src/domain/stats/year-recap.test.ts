import { describe, expect, it, vi } from "vitest";
import type { YearRecapRepository } from "./ports";
import { EMPTY_TOTALS } from "./values";
import { getYearRecap } from "./year-recap";

function fakeRepo(overrides: Partial<YearRecapRepository> = {}) {
  return {
    summary: vi.fn().mockResolvedValue([]),
    series: vi.fn().mockResolvedValue([]),
    genres: vi.fn().mockResolvedValue([]),
    topTitles: vi.fn().mockResolvedValue([]),
    ...overrides,
  } satisfies YearRecapRepository;
}

// Meio-dia de 25/12/2026 em São Paulo.
const now = new Date("2026-12-25T15:00:00Z");

describe("getYearRecap", () => {
  it("sem histórico devolve zeros e os doze meses", async () => {
    const recap = await getYearRecap(fakeRepo(), { now });
    expect(recap).toMatchObject({
      year: 2026,
      episodes: 0,
      movies: 0,
      minutes: 0,
      genres: { series: [], movies: [] },
      topSeries: [],
      topMovies: [],
    });
    expect(recap.months).toHaveLength(12);
    expect(recap.months[0].start).toBe("2026-01-01");
    expect(recap.months[11].start).toBe("2026-12-01");
  });

  it("soma app e importado nos totais, meses e gêneros", async () => {
    const month = { bucketStart: "2026-03-01", movies: 0 };
    const genre = { isMovie: false, genreId: "g", genreName: "Drama" };
    const recap = await getYearRecap(
      fakeRepo({
        summary: vi.fn().mockResolvedValue([
          {
            ...EMPTY_TOTALS,
            period: "current",
            source: "app",
            episodes: 2,
            minutes: 90,
          },
          {
            ...EMPTY_TOTALS,
            period: "current",
            source: "imported",
            movies: 1,
            minutes: 100,
          },
          {
            ...EMPTY_TOTALS,
            period: "undated",
            source: "app",
            minutes: 999,
          },
        ]),
        series: vi.fn().mockResolvedValue([
          { ...month, source: "app", episodes: 2, minutes: 90 },
          { ...month, source: "imported", episodes: 1, minutes: 40 },
        ]),
        genres: vi.fn().mockResolvedValue([
          { ...genre, source: "app", total: 2 },
          { ...genre, source: "imported", total: 1 },
        ]),
      }),
      { now },
    );
    expect(recap).toMatchObject({ episodes: 2, movies: 1, minutes: 190 });
    expect(recap.months[2]).toEqual({
      start: "2026-03-01",
      episodes: 3,
      movies: 0,
      minutes: 130,
    });
    expect(recap.genres.series).toEqual([
      { genreId: "g", name: "Drama", total: 3 },
    ]);
  });

  it("consulta o ano pedido e troca ano inválido ou futuro pelo atual", async () => {
    const repo = fakeRepo();
    expect((await getYearRecap(repo, { year: 2024, now })).year).toBe(2024);
    expect(repo.series).toHaveBeenLastCalledWith({
      bucket: "month",
      from: "2024-01-01",
      to: "2024-12-31",
    });
    for (const year of [2027, 1800, 2025.5, Number.NaN]) {
      expect((await getYearRecap(repo, { year, now })).year).toBe(2026);
    }
  });
});
