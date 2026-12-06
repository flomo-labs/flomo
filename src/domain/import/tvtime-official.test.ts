import { describe, expect, it } from "vitest";
import { importItemsBatchSchema } from "@/contracts/import";
import { parseTvTimeOfficial } from "./tvtime-official";

// Amostras sintéticas: nenhum dado real de pessoa.
const now = new Date("2026-12-01T00:00:00Z");

const v2 = [
  "key,s_id,ep_id,s_no,ep_no,created_at,bulk_type",
  "watch-episode-1,100,5001,1,1,2024-03-01 20:00:00,",
  "watch-episode-2,100,5002,1,2,2024-03-02 20:00:00,fill-previous",
  "other-key,100,5003,1,3,2024-03-02 20:00:00,",
  "watch-episode-4,0,5004,1,4,2024-03-02 20:00:00,",
].join("\n");

const old = [
  "type,entity_type,series_id,episode_id,season_number,episode_number,movie_name,release_date,created_at,watch_date",
  // mesmo episódio do v2, com data de lançamento mais antiga e epoch
  "watch,episode,100,5001,1,1,,,2024-03-05 10:00:00,1709280000",
  "watch,movie,,,,,Filme A,2010-05-01,2023-01-01 10:00:00,",
  "watch,movie,,,,,Filme A,2010-05-01,2023-02-01 10:00:00,",
  "towatch,movie,,,,,Filme A,2010-05-01,2023-03-01 10:00:00,",
  "towatch,movie,,,,,Filme B,0001-01-01,2023-03-01 10:00:00,",
  "follow,movie,,,,,Filme C,2000-01-01,2023-03-01 10:00:00,",
].join("\n");

describe("parseTvTimeOfficial", () => {
  const { items, stats } = parseTvTimeOfficial({
    trackingV2Csv: v2,
    trackingCsv: old,
    now,
  });
  const eps = items.filter((i) => i.kind === "episode");
  const movies = items.filter((i) => i.kind === "movie");

  it("lê só episódios vistos, pula inválidos e junta os dois arquivos", () => {
    expect(stats.episodesSkipped).toBe(1);
    expect(eps).toHaveLength(2);
    // melhor data: a mais antiga entre v2 (2024-03-01 20:00) e epoch (2024-03-01 08:00)
    expect(eps[0]).toMatchObject({
      season: 1,
      number: 1,
      watchedAt: "2024-03-01T08:00:00.000Z",
      precision: "exact",
    });
  });

  it("marcação em lote vira sem data", () => {
    expect(eps[1]).toMatchObject({
      number: 2,
      watchedAt: null,
      precision: "unknown",
    });
  });

  it("filmes: reassistido é um só, visto vence 'para ver', follow é ignorado", () => {
    expect(movies).toHaveLength(2);
    expect(movies[0]).toMatchObject({
      title: "Filme A",
      watched: true,
      releaseYear: 2010,
      watchedAt: "2023-01-01T10:00:00.000Z",
    });
    expect(movies[1]).toMatchObject({
      title: "Filme B",
      watchlist: true,
      watched: false,
      releaseYear: null,
    });
  });

  it("passa no contrato", () => {
    expect(importItemsBatchSchema.safeParse(items).success).toBe(true);
  });
});
