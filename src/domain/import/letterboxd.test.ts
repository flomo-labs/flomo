import { describe, expect, it } from "vitest";
import { importItemsBatchSchema } from "@/contracts/import";
import { letterboxdRating, parseLetterboxd } from "./letterboxd";
import { parseTvTimeExtension } from "./tvtime-extension";

// Amostras sintéticas: nenhum dado real de pessoa.
const now = new Date("2026-12-01T00:00:00Z");

describe("parseLetterboxd", () => {
  const diary = [
    "Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date",
    "2024-02-01,Filme A,2010,https://x/a,4.5,,,2024-01-20",
    "2024-03-01,Filme A,2010,https://x/a,,Yes,,2023-05-02",
  ].join("\n");
  const watched = [
    "Date,Name,Year,Letterboxd URI",
    "2024-02-01,Filme A,2010,https://x/a",
    "2024-02-01,Filme B,1999,https://x/b",
    ",,2000,https://x/c",
  ].join("\n");
  const ratings = [
    "Date,Name,Year,Letterboxd URI,Rating",
    "2024-02-01,Filme B,1999,https://x/b,3.5",
  ].join("\n");
  const watchlist = [
    "Date,Name,Year,Letterboxd URI",
    "2024-02-01,Filme C,2020,https://x/c",
    "2024-02-01,Filme B,1999,https://x/b",
  ].join("\n");

  const { items, stats } = parseLetterboxd({
    diaryCsv: diary,
    watchedCsv: watched,
    ratingsCsv: ratings,
    watchlistCsv: watchlist,
    now,
  });

  it("diário dá a data real (dia); reassistido é um registro só, com a mais antiga", () => {
    const a = items.filter((m) => m.title === "Filme A");
    expect(a).toHaveLength(1);
    expect(a[0]).toMatchObject({
      year: 2010,
      watchedAt: "2023-05-02T00:00:00.000Z",
      precision: "day",
      halfStars: 9,
    });
  });

  it("visto sem diário fica sem data e pega a nota de ratings.csv", () => {
    expect(items.find((m) => m.title === "Filme B")).toMatchObject({
      watched: true,
      watchedAt: null,
      precision: "unknown",
      halfStars: 7,
    });
  });

  it("visto vence vontade de ver; linha sem nome é pulada e contada", () => {
    expect(items.filter((m) => m.title === "Filme B")).toHaveLength(1);
    expect(items.find((m) => m.title === "Filme C")).toMatchObject({
      watched: false,
      watchlist: true,
    });
    expect(stats.moviesSkipped).toBe(1);
  });

  it("passa no contrato e nota fora da escala é ignorada", () => {
    expect(importItemsBatchSchema.safeParse(items).success).toBe(true);
    expect(letterboxdRating("0")).toBeNull();
    expect(letterboxdRating("5.5")).toBeNull();
    expect(letterboxdRating("0.5")).toBe(1);
  });
});

describe("parseTvTimeExtension", () => {
  it("lê o JSON da extensão com o mesmo esquema do formato 3", () => {
    const { items } = parseTvTimeExtension({
      moviesJson: JSON.stringify([
        {
          id: { tvdb: 7, imdb: "tt0000001" },
          title: "Filme X",
          year: 2001,
          is_watched: true,
          watched_at: "2023-05-05T10:00:00Z",
        },
      ]),
      now,
    });
    expect(items[0]).toMatchObject({
      imdb: "tt0000001",
      year: 2001,
      watched: true,
    });
  });
});
