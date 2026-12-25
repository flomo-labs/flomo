import { describe, expect, it } from "vitest";
import { parseBingers } from "./bingers";
import { parseLetterboxd } from "./letterboxd";
import {
  missingWatches,
  planImport,
  type ResolvedDate,
  type Target,
  type WatchedItem,
} from "./plan";
import { parseSuiteTv } from "./suitetv";
import { parseTvTimeOfficial } from "./tvtime-official";

// Repetições assistidas na importação (#1002).

const now = new Date("2026-01-01T00:00:00Z");
const at = (iso: string): ResolvedDate => ({
  watchedAt: new Date(iso),
  precision: "exact",
});
const NONE: ResolvedDate = { watchedAt: null, precision: "unknown" };
const undated = { watchedAt: null, precision: "unknown" };
const exact = (watchedAt: string) => ({ watchedAt, precision: "exact" });

describe("leitura das repetições", () => {
  it("TV Time oficial: uma por linha rewatch, sem data se veio em lote", () => {
    const v2 = [
      "key,s_id,ep_id,s_no,ep_no,season_number,episode_number,created_at,bulk_type",
      "watch-episode-a,100,5001,1,1,,,2020-01-01 20:00:00,",
      "rewatch-episode-a-1,100,5001,,,1,1,2021-02-01 20:00:00,",
      "rewatch-episode-a-2,100,5001,,,1,1,2022-03-01 20:00:00,mark-all",
    ].join("\n");
    const { items } = parseTvTimeOfficial({ trackingV2Csv: v2, now });
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      watchedAt: "2020-01-01T20:00:00.000Z",
      extraWatches: [exact("2021-02-01T20:00:00.000Z"), undated],
    });
  });

  it("Suite TV: só a data diferente da primeira conta", () => {
    const first = Date.parse("2020-01-01T10:00:00Z");
    const again = Date.parse("2023-01-01T10:00:00Z");
    const { items } = parseSuiteTv({
      moviesNdjson: JSON.stringify({
        title: "Filme",
        watchedAt: first,
        rewatchDates: [first, again, again],
      }),
      now,
    });
    expect(items[0]).toMatchObject({
      watchedAt: "2020-01-01T10:00:00.000Z",
      extraWatches: [exact("2023-01-01T10:00:00.000Z")],
    });
  });

  it("Bingers: plays com a última data e o resto sem data", () => {
    const { items } = parseBingers({
      watchesCsv: [
        "type,title,tvdb_id,tmdb_id,season_number,episode_number,first_watched_at,last_watched_at,plays",
        "movie,Filme,,7,,,2020-01-01T10:00:00.000Z,2022-01-01T10:00:00.000Z,3",
      ].join("\n"),
      now,
    });
    expect(items[0]).toMatchObject({
      watchedAt: "2020-01-01T10:00:00.000Z",
      extraWatches: [exact("2022-01-01T10:00:00.000Z"), undated],
    });
  });

  it("Letterboxd: uma por sessão, e Rewatch sem sessão anterior soma uma sem data", () => {
    const header = "Name,Year,Rewatch,Watched Date";
    const { items } = parseLetterboxd({
      diaryCsv: [
        header,
        "A,2000,,2020-01-01",
        "A,2000,Yes,2021-01-01",
        "B,2000,Yes,2022-01-01",
      ].join("\n"),
      now,
    });
    expect(items[0].extraWatches).toEqual([
      { watchedAt: "2021-01-01T12:00:00.000Z", precision: "day" },
    ]);
    expect(items[1]).toMatchObject({
      watchedAt: "2022-01-01T12:00:00.000Z",
      extraWatches: [undated],
    });
  });
});

describe("missingWatches", () => {
  const file = [at("2020-05-01T12:00:00Z"), at("2021-05-01T12:00:00Z"), NONE];

  it("casa primeiro pelo dia e não passa do total do arquivo", () => {
    expect(missingWatches(file, [at("2021-05-01T23:00:00Z")])).toEqual([
      NONE,
      file[0],
    ]);
    expect(missingWatches(file, file)).toEqual([]);
    expect(missingWatches(file, [NONE, NONE, NONE, NONE])).toEqual([]);
  });

  it("registro de outro dia cobre antes a vez sem data", () => {
    expect(missingWatches(file, [at("2024-01-01T12:00:00Z")])).toEqual([
      file[0],
      file[1],
    ]);
  });
});

describe("planImport com repetições", () => {
  const snapshot = (
    details?: WatchedItem,
  ): Parameters<typeof planImport>[1] => ({
    watchedEpisodeIds: new Set(details ? ["e1"] : []),
    watchedMovieTitleIds: new Set(),
    library: new Map(),
    watchedDetails: new Map(details ? [["ep:e1", details]] : []),
  });
  const target: Target = {
    kind: "episode",
    titleId: "s1",
    episodeId: "e1",
    date: at("2019-01-01T12:00:00Z"),
    repeats: [at("2021-01-01T12:00:00Z"), NONE],
    halfStars: 8,
  };

  it("item novo: um registro por vez, da mais antiga para a mais nova", () => {
    const plan = planImport([target], snapshot(), "b1");
    expect(
      plan.events.map((e) => [e.externalRef, e.precision, e.halfStars]),
    ).toEqual([
      ["ep:e1", "unknown", null],
      ["ep:e1#2", "exact", 8],
      ["ep:e1#3", "exact", null],
    ]);
    expect(plan.progress[0].watchedAt).toEqual(
      new Date("2021-01-01T12:00:00Z"),
    );
    expect(plan.conflicts.rewatchesAdded).toBe(2);
    expect(plan.imported).toBe(1);
  });

  it("item já importado: entra só o que falta, atrás do registro atual", () => {
    const plan = planImport(
      [target],
      snapshot({
        dateMissing: false,
        undatedEventId: null,
        records: [at("2024-01-01T12:00:00Z")],
        externalRefs: ["ep:e1"],
        hasRating: true,
        batchId: null,
      }),
      "b1",
    );
    expect(plan.events.map((e) => [e.externalRef, e.beforeExisting])).toEqual([
      ["ep:e1#2", true],
      ["ep:e1#3", true],
    ]);
    expect(plan.conflicts.rewatchesAdded).toBe(2);
    expect(plan.progressAdvances[0].watchedAt).toEqual(
      new Date("2021-01-01T12:00:00Z"),
    );
  });
});
