import { describe, expect, it } from "vitest";
import { fillBuckets } from "./fill-buckets";
import { getStatsOverview } from "./get-stats";
import type { StatsRepository } from "./ports";
import { buildWindow, elapsedDays, todayInSaoPaulo } from "./window";

// 2026-12-13 é domingo.
const TODAY = "2026-12-13";

describe("buildWindow", () => {
  it("semana: domingo a sábado, balde dia", () => {
    expect(buildWindow("week", "2026-12-16")).toMatchObject({
      bucket: "day",
      from: "2026-12-13",
      to: "2026-12-19",
      prevFrom: "2026-12-06",
      prevTo: "2026-12-12",
    });
  });

  it("mês e ano, com seta para trás", () => {
    expect(buildWindow("month", TODAY, -1)).toMatchObject({
      bucket: "day",
      from: "2026-11-01",
      to: "2026-11-30",
      prevTo: "2026-10-31",
    });
    expect(buildWindow("year", TODAY)).toMatchObject({
      bucket: "month",
      from: "2026-01-01",
      to: "2026-12-31",
      prevFrom: "2025-01-01",
    });
  });

  it("tudo não tem limites nem período anterior", () => {
    expect(buildWindow("all", TODAY)).toMatchObject({
      bucket: "year",
      from: null,
      prevTo: null,
    });
  });

  it("não deixa avançar para o futuro", () => {
    expect(buildWindow("year", TODAY, 3).from).toBe("2026-01-01");
  });
});

describe("todayInSaoPaulo", () => {
  it("usa o dia local, não o UTC", () => {
    expect(todayInSaoPaulo(new Date("2026-12-14T01:30:00Z"))).toBe(
      "2026-12-13",
    );
  });
});

describe("elapsedDays", () => {
  it("conta só os dias já passados", () => {
    expect(elapsedDays(buildWindow("week", TODAY), TODAY, null)).toBe(1);
    expect(elapsedDays(buildWindow("month", TODAY, -1), TODAY, null)).toBe(30);
  });
});

describe("fillBuckets", () => {
  it("preenche dias vazios e posiciona origens", () => {
    const filled = fillBuckets(buildWindow("week", TODAY), TODAY, [
      {
        bucketStart: "2026-12-14",
        source: "imported",
        episodes: 2,
        movies: 0,
        minutes: 90,
      },
    ]);
    expect(filled).toHaveLength(7);
    expect(filled[1]).toEqual({
      start: "2026-12-14",
      app: { episodes: 0, movies: 0, minutes: 0 },
      imported: { episodes: 2, movies: 0, minutes: 90 },
    });
  });

  it("ano tem 12 meses e tudo vai do primeiro ano até o atual", () => {
    expect(fillBuckets(buildWindow("year", TODAY), TODAY, [])).toHaveLength(12);
    const all = fillBuckets(buildWindow("all", TODAY), TODAY, [
      {
        bucketStart: "2024-01-01",
        source: "app",
        episodes: 1,
        movies: 0,
        minutes: 40,
      },
    ]);
    expect(all.map((p) => p.start)).toEqual([
      "2024-01-01",
      "2025-01-01",
      "2026-01-01",
    ]);
  });
});

describe("getStatsOverview", () => {
  const totals = {
    episodes: 3,
    movies: 1,
    minutes: 200,
    ratingsCount: 2,
    halfStarsSum: 15,
  };
  const repo: StatsRepository = {
    summary: async () => [
      { period: "current", source: "app", ...totals },
      { period: "undated", source: "imported", ...totals },
    ],
    series: async () => [],
    ratings: async () => [],
    ratingsByType: async () => [],
    genres: async () => [],
    library: async () => [{ status: "watched", total: 4 }],
    firstDay: async () => "2026-12-01",
  };

  it("separa períodos, zera o que falta e completa a biblioteca", async () => {
    const o = await getStatsOverview(repo, {
      range: "month",
      now: new Date("2026-12-13T15:00:00Z"),
    });
    expect(o.current.app).toEqual(totals);
    expect(o.current.imported.minutes).toBe(0);
    expect(o.previous?.app.minutes).toBe(0);
    expect(o.undated.imported).toEqual(totals);
    expect(o.library).toEqual({
      watchlist: 0,
      watching: 0,
      paused: 0,
      watched: 4,
      dropped: 0,
    });
    expect(o.series).toHaveLength(31);
    expect(o.elapsedDays).toBe(13);
  });

  it("em Tudo não há período anterior", async () => {
    const o = await getStatsOverview(repo, { range: "all" });
    expect(o.previous).toBeNull();
    // Da primeira data real (1/12) até hoje, não do início do ano.
    expect(o.elapsedDays).toBeGreaterThan(0);
  });

  it("deslocamento inválido volta ao período atual", () => {
    expect(buildWindow("week", TODAY, Number.NaN)).toEqual(
      buildWindow("week", TODAY, 0),
    );
    expect(buildWindow("week", TODAY, -0.5)).toEqual(
      buildWindow("week", TODAY),
    );
  });
});
