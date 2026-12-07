import { describe, expect, it } from "vitest";
import { importItemsBatchSchema } from "@/contracts/import";
import {
  bingersRating,
  bingersSeriesState,
  detectBingersFiles,
  parseBingers,
} from "./bingers";

// Amostras sintéticas: nenhum dado real de pessoa.
const now = new Date("2026-12-01T00:00:00Z");

const libraryHead =
  "type,title,original_title,year,tvdb_id,tmdb_id,favorite,list_status,added_at,for_later_at,stopped_watching_at,hidden_at";
const library = [
  libraryHead,
  "series,Série A,,2010,100,1000,false,watching,2024-01-01T00:00:00.000Z,,,",
  "series,Série B,,2011,200,2000,true,following,2024-01-01T00:00:00.000Z,,,",
  "series,Série C,,2012,300,3000,false,following,2024-01-01T00:00:00.000Z,,,",
  "series,Série D,,2013,400,4000,false,stopped,2024-01-01T00:00:00.000Z,,2024-02-01T00:00:00.000Z,",
  "series,Série E,,2014,500,5000,false,for_later,2024-01-01T00:00:00.000Z,2024-02-01T00:00:00.000Z,,",
  "series,Série F,,2015,600,6000,false,watching,2024-01-01T00:00:00.000Z,,,2024-03-01T00:00:00.000Z",
  "movie,Filme X,,2001,,7000,false,following,2024-01-01T00:00:00.000Z,,,",
  "movie,Filme Y,,2002,,8000,false,following,2024-01-01T00:00:00.000Z,,,",
  "movie,Filme Z,,,,,false,following,2024-01-01T00:00:00.000Z,,,",
].join("\n");

const watchesHead =
  "type,title,tvdb_id,tmdb_id,season_number,episode_number,first_watched_at,last_watched_at,plays";
const watches = [
  watchesHead,
  "episode,Série A,100,1000,1,1,2024-05-01T20:00:00.000Z,2024-05-01T20:00:00.000Z,1",
  "episode,Série A,100,1000,1,2,2024-05-02T20:00:00.000Z,2024-06-02T20:00:00.000Z,2",
  "episode,Série B,200,2000,1,1,2024-05-03T20:00:00.000Z,2024-05-03T20:00:00.000Z,1",
  "episode,Série F,600,6000,1,1,2024-05-03T20:00:00.000Z,2024-05-03T20:00:00.000Z,1",
  "episode,Sem id,,,1,1,2024-05-03T20:00:00.000Z,2024-05-03T20:00:00.000Z,1",
  "movie,Filme Y,,8000,,,2024-05-04T20:00:00.000Z,2024-05-04T20:00:00.000Z,1",
].join("\n");

const ratingsHead =
  "type,title,tvdb_id,tmdb_id,season_number,episode_number,rating,favorite_character,emotions";
const ratings = [
  ratingsHead,
  "episode,Série A,100,1000,1,1,4.5,Fulano,happy",
  "episode,Série A,100,1000,9,9,5,,",
  "movie,Filme Y,,8000,,,3.5,,",
  "movie,Filme X,,7000,,,5,,",
].join("\n");

describe("parseBingers", () => {
  const { items, stats } = parseBingers({
    libraryCsv: library,
    watchesCsv: watches,
    ratingsCsv: ratings,
    now,
  });
  const series = items.flatMap((i) => (i.kind === "series" ? [i] : []));
  const episodes = items.flatMap((i) => (i.kind === "episode" ? [i] : []));
  const movies = items.flatMap((i) => (i.kind === "movie" ? [i] : []));

  it("estado da série segue as definições aprovadas", () => {
    const state = (t: string) => series.find((s) => s.title === t)?.state;
    expect(state("Série A")).toBeNull(); // watching: regra automática
    expect(state("Série B")).toBeNull(); // following com episódio visto
    expect(state("Série C")).toBe("watchlist"); // following sem visto
    expect(state("Série D")).toBe("dropped");
    expect(state("Série E")).toBe("paused");
    expect(series.find((s) => s.title === "Série F")).toBeUndefined();
  });

  it("episódio casa por série, temporada e número; nota x2 só de assistido", () => {
    const e1 = episodes.find((e) => e.seriesTvdb === 100 && e.number === 1);
    expect(e1).toMatchObject({
      season: 1,
      halfStars: 9,
      precision: "exact",
      watchedAt: "2024-05-01T20:00:00.000Z",
    });
    expect(e1?.episodeTvdb).toBeNull();
    // nota de episódio não visto não entra
    expect(episodes.find((e) => e.season === 9)).toBeUndefined();
  });

  it("reassistido vira um registro com a primeira data", () => {
    const e2 = episodes.filter((e) => e.seriesTvdb === 100 && e.number === 2);
    expect(e2).toHaveLength(1);
    expect(e2[0].watchedAt).toBe("2024-05-02T20:00:00.000Z");
  });

  it("oculto fica de fora e episódio sem id é contado", () => {
    expect(episodes.some((e) => e.seriesTvdb === 600)).toBe(false);
    expect(stats.episodesSkipped).toBe(1);
  });

  it("filme casa por tmdb; visto leva nota e data; quero ver sem nota", () => {
    const y = movies.find((m) => m.title === "Filme Y");
    expect(y).toMatchObject({
      tmdb: 8000,
      watched: true,
      watchlist: false,
      halfStars: 7,
      year: 2002,
    });
    const x = movies.find((m) => m.title === "Filme X");
    expect(x).toMatchObject({
      watched: false,
      watchlist: true,
      halfStars: null,
    });
    expect(movies.find((m) => m.title === "Filme Z")?.tmdb).toBeNull();
    expect(movies.filter((m) => m.title === "Filme Y")).toHaveLength(1);
  });

  it("itens passam no contrato", () => {
    expect(importItemsBatchSchema.safeParse(items.slice(0, 100)).success).toBe(
      true,
    );
  });

  it("não guarda campos fora do escopo", () => {
    expect(JSON.stringify(items)).not.toMatch(/Fulano|happy|favorite/);
  });

  it("pico em lote vira sem data", () => {
    const rows = Array.from(
      { length: 6 },
      (_, i) =>
        `episode,Série A,100,1000,1,${i + 1},2024-05-01T20:00:30.000Z,2024-05-01T20:00:30.000Z,1`,
    );
    const r = parseBingers({
      watchesCsv: [watchesHead, ...rows].join("\n"),
      now,
    });
    expect(r.items.every((i) => i.kind === "episode" && !i.watchedAt)).toBe(
      true,
    );
  });
});

describe("helpers", () => {
  it("nota de 0,5 a 5 vira 1 a 10", () => {
    expect(bingersRating("0.5")).toBe(1);
    expect(bingersRating("5")).toBe(10);
    expect(bingersRating("0")).toBeNull();
    expect(bingersRating("")).toBeNull();
  });
  it("estado", () => {
    expect(bingersSeriesState("watching", false)).toBeNull();
    expect(bingersSeriesState("following", false)).toBe("watchlist");
  });
  it("detecta pelas colunas, não pelo nome (ratings.csv do Letterboxd não)", () => {
    const f = detectBingersFiles({
      "a.csv": library,
      "b.csv": watches,
      "ratings.csv": ratings,
    });
    expect(f?.libraryCsv).toBe(library);
    expect(f?.ratingsCsv).toBe(ratings);
    expect(
      detectBingersFiles({
        "ratings.csv": "Date,Name,Year,Letterboxd URI,Rating\n",
      }),
    ).toBeNull();
  });
});
