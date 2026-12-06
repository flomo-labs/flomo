import { describe, expect, it } from "vitest";
import { importItemsBatchSchema } from "@/contracts/import";
import {
  ImportFileError,
  mapSeriesStatus,
  parseTvTimeFormat3,
} from "./tvtime-format3";

// Amostras sintéticas: nenhum dado real de pessoa (regra do projeto).
const now = new Date("2026-12-01T00:00:00Z");

const ep = (n: number, watchedAt: string | null, id = 9000 + n) => ({
  id: { tvdb: id, imdb: "" },
  number: n,
  is_watched: watchedAt !== null,
  watched_at: watchedAt,
});

const shows = JSON.stringify([
  {
    id: { tvdb: 111, imdb: "" },
    title: "Série A",
    status: "watch_later",
    seasons: [
      {
        number: 1,
        episodes: [ep(1, "2024-03-01T20:00:00.000Z"), ep(2, null)],
      },
      { number: 0, episodes: [ep(1, "2024-03-02T20:00:00.000Z", 8001)] },
    ],
  },
  { id: { tvdb: 0 }, title: "Sem id" },
]);

describe("parseTvTimeFormat3", () => {
  it("lê séries e só episódios vistos, e o resultado passa no contrato", () => {
    const { items, stats } = parseTvTimeFormat3({ showsJson: shows, now });
    expect(stats.seriesSkipped).toBe(1);
    expect(items.filter((i) => i.kind === "series")).toEqual([
      { kind: "series", tvdb: 111, title: "Série A", state: "paused" },
    ]);
    const eps = items.filter((i) => i.kind === "episode");
    expect(eps).toHaveLength(2);
    expect(eps[0]).toMatchObject({
      season: 1,
      number: 1,
      precision: "exact",
      watchedAt: "2024-03-01T20:00:00.000Z",
    });
    expect(importItemsBatchSchema.safeParse(items).success).toBe(true);
  });

  it("marcação em lote (mesmo minuto) vira sem data", () => {
    const many = Array.from({ length: 6 }, (_, i) =>
      ep(i + 1, "2024-03-01T20:00:10.000Z"),
    );
    const json = JSON.stringify([
      {
        id: { tvdb: 5 },
        title: "Lote",
        status: "up_to_date",
        seasons: [{ number: 1, episodes: many }],
      },
    ]);
    const { items } = parseTvTimeFormat3({ showsJson: json, now });
    const eps = items.filter((i) => i.kind === "episode");
    expect(eps.every((e) => e.watchedAt === null)).toBe(true);
    expect(eps.every((e) => e.precision === "unknown")).toBe(true);
  });

  it("filmes: imdb -1 vira ausente, nota 1-10 vira meias estrelas, vontade de ver", () => {
    const movies = JSON.stringify([
      {
        id: { tvdb: 7, imdb: "tt0000001" },
        title: "Filme X",
        is_watched: true,
        watched_at: "2023-05-05T10:00:00Z",
      },
      { id: { tvdb: 8, imdb: "-1" }, title: "Filme Y", is_watched: false },
      { id: { tvdb: 9 }, title: "Filme Z", is_watched: false },
    ]);
    const csv = [
      "imdb_id,tvdb_id,type,title,season,episode,is_special,is_watched,watched_at,status,is_watchlisted,rating",
      "tt0000001,7,movie,Filme X,,,,true,,,false,7",
      "-1,8,movie,Filme Y,,,,false,,,true,",
    ].join("\n");
    const { items } = parseTvTimeFormat3({
      moviesJson: movies,
      activityCsv: csv,
      now,
    });
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({ title: "Filme X", halfStars: 7 });
    expect(items[1]).toMatchObject({
      title: "Filme Y",
      imdb: null,
      watchlist: true,
      halfStars: null,
    });
  });

  it("data futura ou inválida vira sem data", () => {
    const json = JSON.stringify([
      {
        id: { tvdb: 1 },
        title: "F",
        is_watched: true,
        watched_at: "2099-01-01T00:00:00Z",
      },
    ]);
    const { items } = parseTvTimeFormat3({ moviesJson: json, now });
    expect(items[0]).toMatchObject({ watchedAt: null, precision: "unknown" });
  });
});

describe("casos de borda", () => {
  it("pula ids, temporadas e números fora do contrato, e o lote passa", () => {
    const json = JSON.stringify([
      {
        id: { tvdb: 3_000_000_000 },
        title: "Id enorme",
        seasons: [],
      },
      {
        id: { tvdb: 4 },
        title: "Ok",
        seasons: [
          {
            number: 1,
            episodes: [
              ep(200_000, "2024-01-01T10:00:00Z"),
              ep(1, "2024-01-02T10:00:00Z"),
            ],
          },
        ],
      },
    ]);
    const { items, stats } = parseTvTimeFormat3({ showsJson: json, now });
    expect(stats).toMatchObject({ seriesSkipped: 1, episodesSkipped: 1 });
    expect(importItemsBatchSchema.safeParse(items).success).toBe(true);
  });

  it("episódio e filme repetidos viram um registro, com a data mais antiga", () => {
    const json = JSON.stringify([
      {
        id: { tvdb: 4 },
        title: "S",
        seasons: [
          {
            number: 1,
            episodes: [
              ep(1, "2024-05-01T10:00:00Z"),
              ep(1, "2024-01-01T10:00:00Z"),
            ],
          },
        ],
      },
    ]);
    const { items } = parseTvTimeFormat3({ showsJson: json, now });
    const eps = items.filter((i) => i.kind === "episode");
    expect(eps).toHaveLength(1);
    expect(eps[0]).toMatchObject({ watchedAt: "2024-01-01T10:00:00.000Z" });
  });

  it("achou a nota do filme mesmo com ids diferentes no CSV e no JSON", () => {
    const movies = JSON.stringify([
      { id: { tvdb: 5, imdb: "-1" }, title: "Filme W", is_watched: true },
    ]);
    const csv = [
      "imdb_id,tvdb_id,type,title,season,episode,is_special,is_watched,watched_at,status,is_watchlisted,rating",
      "tt0000009,5,movie,Filme W,,,,true,,,false,8",
    ].join("\n");
    const { items } = parseTvTimeFormat3({
      moviesJson: movies,
      activityCsv: csv,
      now,
    });
    expect(items[0]).toMatchObject({ halfStars: 8 });
  });

  it("JSON cortado vira ImportFileError", () => {
    expect(() => parseTvTimeFormat3({ showsJson: "[{", now })).toThrow(
      ImportFileError,
    );
  });
});

describe("mapSeriesStatus", () => {
  it("segue as decisões do Renato", () => {
    expect(mapSeriesStatus("not_started_yet", false)).toBe("watchlist");
    expect(mapSeriesStatus("watch_later", false)).toBe("paused");
    expect(mapSeriesStatus("stopped", false)).toBe("dropped");
    expect(mapSeriesStatus("up_to_date", false)).toBeNull();
    expect(mapSeriesStatus("continuing", true)).toBeNull();
    expect(mapSeriesStatus("up_to_date", true)).toBeNull();
    expect(mapSeriesStatus(undefined, true)).toBe("watchlist");
  });
});
