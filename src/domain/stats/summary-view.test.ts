import { describe, expect, it } from "vitest";
import type { StatsOverview } from "./get-stats";
import { buildSummaryView } from "./summary-view";
import { EMPTY_TOTALS, type StatsTotals } from "./values";
import { buildWindow } from "./window";

const totals = (t: Partial<StatsTotals>): StatsTotals => ({
  ...EMPTY_TOTALS,
  ...t,
});
const by = (
  app: Partial<StatsTotals>,
  imported: Partial<StatsTotals> = {},
) => ({
  app: totals(app),
  imported: totals(imported),
});
const zero = { episodes: 0, movies: 0, minutes: 0 };

function overview(over: Partial<StatsOverview> = {}): StatsOverview {
  return {
    window: buildWindow("month", "2026-12-13"),
    current: by(
      { episodes: 4, movies: 1, minutes: 300 },
      { episodes: 6, minutes: 200 },
    ),
    previous: by({ episodes: 2, minutes: 150 }),
    undated: by({ episodes: 3 }, { episodes: 5 }),
    elapsedDays: 13,
    series: [
      {
        start: "2026-12-01",
        app: { ...zero, episodes: 4, minutes: 300 },
        imported: { ...zero, episodes: 6, minutes: 200 },
      },
    ],
    ratings: [
      { source: "app", halfStars: 10, total: 2 },
      { source: "imported", halfStars: 6, total: 2 },
    ],
    library: { watchlist: 1, watching: 2, paused: 0, watched: 3, dropped: 0 },
    ...over,
  };
}

describe("buildSummaryView", () => {
  it("com importados soma as duas origens", () => {
    const v = buildSummaryView(overview(), true);
    expect(v.episodes.count).toBe(10);
    expect(v.time.minutes).toBe(500);
    expect(v.episodes.buckets[0]).toMatchObject({ app: 4, imported: 6 });
  });

  it("sem importados conta só o app, inclusive nas barras e notas", () => {
    const v = buildSummaryView(overview(), false);
    expect(v.episodes.count).toBe(4);
    expect(v.time.minutes).toBe(300);
    expect(v.episodes.buckets[0]).toMatchObject({ app: 4, imported: 0 });
    expect(v.ratings.count).toBe(2);
    expect(v.ratings.average).toBe(5);
  });

  it("média de notas pelas meias estrelas", () => {
    const v = buildSummaryView(overview(), true);
    expect(v.ratings.count).toBe(4);
    expect(v.ratings.average).toBe(4);
    expect(v.ratings.distribution[5]).toBe(2);
    expect(v.ratings.distribution[9]).toBe(2);
  });

  it("variação só com dados nos dois períodos", () => {
    const v = buildSummaryView(overview(), false);
    expect(v.episodes.delta).toEqual({ percent: 100, direction: "up" });
    expect(v.movies.delta).toBeNull();
    const none = buildSummaryView(overview({ previous: null }), false);
    expect(none.episodes.delta).toBeNull();
  });

  it("sem data: avisa nas janelas e soma em Tudo", () => {
    expect(buildSummaryView(overview(), true).undated).toBe(8);
    expect(buildSummaryView(overview(), false).undated).toBe(3);
    const all = buildSummaryView(
      overview({ window: buildWindow("all", "2026-12-13"), previous: null }),
      false,
    );
    expect(all.undated).toBe(0);
    expect(all.episodes.count).toBe(7);
  });

  it("vazio só sem biblioteca e sem histórico", () => {
    const empty = overview({
      current: by({}),
      previous: null,
      undated: by({}),
      series: [],
      ratings: [],
      library: { watchlist: 0, watching: 0, paused: 0, watched: 0, dropped: 0 },
    });
    expect(buildSummaryView(empty, true).isEmpty).toBe(true);
    expect(buildSummaryView(overview(), true).isEmpty).toBe(false);
  });

  it("em Tudo limita os gráficos aos últimos 10 anos (20 no tempo)", () => {
    const series = Array.from({ length: 25 }, (_, i) => ({
      start: `${2002 + i}-01-01`,
      app: { ...zero, episodes: 1, minutes: 1 },
      imported: { ...zero },
    }));
    const v = buildSummaryView(
      overview({ window: buildWindow("all", "2026-12-13"), series }),
      false,
    );
    expect(v.episodes.buckets).toHaveLength(10);
    expect(v.episodes.buckets[9].start).toBe("2026-01-01");
    expect(v.time.buckets).toHaveLength(20);
    expect(v.movies.buckets[0].start).toBe("2017-01-01");
  });
});
