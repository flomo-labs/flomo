import { describe, expect, it } from "vitest";
import { importItemsBatchSchema } from "@/contracts/import";
import { epochMsToIso, parseSuiteTv } from "./suitetv";
import { ImportFileError } from "./tvtime-format3";

// Amostras sintéticas: nenhum dado real de pessoa (regra do projeto).
const now = new Date("2026-12-01T00:00:00Z");
const T = Date.UTC(2024, 2, 1, 20, 0, 0);
const nd = (...rows: object[]) => rows.map((r) => JSON.stringify(r)).join("\n");

const ep = (season: number, number: number, watchedAt: number, extra = {}) => ({
  tvdbEpisodeId: 5000 + season * 100 + number,
  season,
  number,
  watchedAt,
  rating: null,
  rewatchCount: 0,
  rewatchDates: [],
  emotions: ["x"],
  ...extra,
});

const show = (tvdbId: number, extra: Record<string, unknown> = {}) => ({
  tvdbId,
  title: `Série ${tvdbId}`,
  isFavorite: true,
  isStopped: false,
  isWatchlisted: false,
  snoozedAt: null,
  titleRatings: [{ season: 1, rating: 8 }],
  watched: [ep(1, 1, T, { rating: 8 })],
  ...extra,
});

describe("parseSuiteTv", () => {
  it("lê episódios com nota direta, ignora nota de série e passa no contrato", () => {
    const { items } = parseSuiteTv({ showsNdjson: nd(show(1)), now });
    expect(items).toEqual([
      { kind: "series", tvdb: 1, title: "Série 1", state: null },
      {
        kind: "episode",
        seriesTvdb: 1,
        seriesTitle: "Série 1",
        episodeTvdb: 5101,
        season: 1,
        number: 1,
        watchedAt: "2024-03-01T20:00:00.000Z",
        precision: "exact",
        halfStars: 8,
      },
    ]);
    expect(importItemsBatchSchema.safeParse(items).success).toBe(true);
  });

  it("mapeia o estado da série", () => {
    const state = (extra: Record<string, unknown>) =>
      parseSuiteTv({ showsNdjson: nd(show(1, extra)), now }).items[0];
    expect(state({ isStopped: true })).toMatchObject({ state: "dropped" });
    expect(state({ snoozedAt: T })).toMatchObject({ state: "paused" });
    expect(state({ isStopped: true, snoozedAt: T })).toMatchObject({
      state: "dropped",
    });
    expect(state({ isWatchlisted: true })).toMatchObject({
      state: "watchlist",
    });
    expect(state({ watched: [] })).toMatchObject({ state: "watchlist" });
    expect(state({ isFavorite: false })).toMatchObject({ state: null });
  });

  it("episódios em pico viram sem data e repetidos viram um só", () => {
    const watched = [
      ...Array.from({ length: 6 }, (_, i) => ep(1, i + 1, T)),
      ep(2, 1, T + 3_600_000),
      ep(2, 1, T + 7_200_000),
      ep(3, 1, 0),
    ];
    const { items } = parseSuiteTv({
      showsNdjson: nd(show(1, { watched })),
      now,
    });
    const eps = items.filter((i) => i.kind === "episode");
    expect(eps).toHaveLength(8);
    expect(eps.filter((e) => e.watchedAt === null)).toHaveLength(7);
    expect(eps.find((e) => e.season === 2)?.watchedAt).toBe(
      "2024-03-01T21:00:00.000Z",
    );
  });

  it("filme: casa por TMDB, sem data vira Quero ver, sem nota quando não visto", () => {
    const { items } = parseSuiteTv({
      moviesNdjson: nd(
        {
          realTmdbId: 77,
          tvdbId: 9,
          title: "Visto",
          year: 2020,
          watchedAt: T,
          rating: 10,
          isFavorite: true,
        },
        {
          realTmdbId: null,
          title: "Quero",
          year: 2021,
          watchedAt: null,
          rating: 6,
        },
        { title: "" },
      ),
      now,
    });
    expect(items[0]).toMatchObject({
      kind: "movie",
      tmdb: 77,
      tvdb: 9,
      watched: true,
      watchlist: false,
      halfStars: 10,
      watchedAt: "2024-03-01T20:00:00.000Z",
    });
    expect(items[1]).toMatchObject({
      tmdb: null,
      watched: false,
      watchlist: true,
      halfStars: null,
      watchedAt: null,
    });
    expect(items).toHaveLength(2);
    expect(importItemsBatchSchema.safeParse(items).success).toBe(true);
  });

  it("não lê campos pessoais e rejeita NDJSON inválido", () => {
    const { items } = parseSuiteTv({
      showsNdjson: nd(show(1, { email: "a@b.c" })),
      now,
    });
    expect(JSON.stringify(items)).not.toContain("a@b.c");
    expect(() => parseSuiteTv({ showsNdjson: "{oops", now })).toThrow(
      ImportFileError,
    );
  });

  it("converte data em milissegundos", () => {
    expect(epochMsToIso(T, now)).toBe("2024-03-01T20:00:00.000Z");
    expect(epochMsToIso(Date.UTC(2030, 0, 1), now)).toBeNull();
    expect(epochMsToIso(null, now)).toBeNull();
  });
});
