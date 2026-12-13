import { describe, expect, it } from "vitest";
import { buildDetailView, parseBlock } from "./detail-view";
import type { StatsDetail } from "./get-detail";
import type { StatsOverview } from "./get-stats";
import { EMPTY_TOTALS, type StatsTotals } from "./values";
import { buildWindow } from "./window";

const totals = (t: Partial<StatsTotals>): StatsTotals => ({
  ...EMPTY_TOTALS,
  ...t,
});
const zero = { episodes: 0, movies: 0, minutes: 0 };

const overview: StatsOverview = {
  window: buildWindow("month", "2026-12-13"),
  current: {
    app: totals({ episodes: 4, movies: 1, minutes: 300 }),
    imported: totals({ episodes: 6, minutes: 200 }),
  },
  previous: { app: totals({ episodes: 5 }), imported: totals({}) },
  undated: { app: totals({ episodes: 2 }), imported: totals({}) },
  elapsedDays: 10,
  series: [
    {
      start: "2026-12-01",
      app: { ...zero, episodes: 4, minutes: 300 },
      imported: { ...zero, episodes: 6, minutes: 200 },
    },
  ],
  ratings: [],
  library: { watching: 0, watchlist: 0, paused: 0, watched: 0, dropped: 0 },
};

const detail: StatsDetail = {
  window: overview.window,
  ratings: [
    { isMovie: false, source: "app", halfStars: 10, total: 2 },
    { isMovie: false, source: "imported", halfStars: 6, total: 2 },
    { isMovie: true, source: "app", halfStars: 8, total: 1 },
  ],
  genres: [
    {
      isMovie: false,
      source: "app",
      genreId: "1",
      genreName: "Drama",
      total: 3,
    },
    { isMovie: true, source: "app", genreId: "2", genreName: "Ação", total: 1 },
  ],
};

describe("buildDetailView (#860)", () => {
  it("reconhece só os blocos conhecidos", () => {
    expect(parseBlock("episodios")).toBe("episodios");
    expect(parseBlock("biblioteca")).toBeNull();
  });

  it("episódios: soma importados, média por dia, gêneros e notas do tipo", () => {
    const v = buildDetailView("episodios", overview, detail, true);
    expect(v.total).toBe(10);
    expect(v.perDay).toBe(1);
    expect(v.hasImportedBuckets).toBe(true);
    expect(v.undated).toBe(2);
    expect(v.genres).toEqual([
      { isMovie: false, items: [{ genreId: "1", name: "Drama", total: 3 }] },
    ]);
    expect(v.ratings).toHaveLength(1);
    expect(v.ratings[0].count).toBe(4);
    expect(v.ratings[0].average).toBe(4.0);
  });

  it("sem importados: só o app, sem barra importada", () => {
    const v = buildDetailView("episodios", overview, detail, false);
    expect(v.total).toBe(4);
    expect(v.hasImportedBuckets).toBe(false);
    expect(v.ratings[0].count).toBe(2);
  });

  it("notas: um bloco por tipo, sem barras por período nem média por dia", () => {
    const v = buildDetailView("notas", overview, detail, true);
    expect(v.ratings.map((r) => r.isMovie)).toEqual([false, true]);
    expect(v.buckets).toEqual([]);
    expect(v.perDay).toBeNull();
    expect(v.isEmpty).toBe(false);
  });

  it("tempo: minutos, sem gêneros", () => {
    const v = buildDetailView("tempo", overview, detail, true);
    expect(v.total).toBe(500);
    expect(v.genres).toEqual([]);
  });

  it("em Tudo não há média por dia", () => {
    const all = { ...overview, window: buildWindow("all", "2026-12-13") };
    expect(buildDetailView("filmes", all, detail, true).perDay).toBeNull();
  });

  it("sem histórico no período fica vazio", () => {
    const empty: StatsOverview = {
      ...overview,
      current: { app: totals({}), imported: totals({}) },
      undated: { app: totals({}), imported: totals({}) },
      series: [],
    };
    expect(buildDetailView("filmes", empty, detail, true).isEmpty).toBe(true);
  });
});
