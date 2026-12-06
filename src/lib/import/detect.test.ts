import { describe, expect, it } from "vitest";
import {
  baseName,
  classifyJson,
  detectImport,
  ImportDetectError,
} from "./detect";

// Amostras sintéticas: nenhum dado real de pessoa.
const now = new Date("2026-12-01T00:00:00Z");

const shows = JSON.stringify([
  {
    id: { tvdb: 111, imdb: "" },
    title: "Série A",
    status: "up_to_date",
    seasons: [
      {
        number: 1,
        episodes: [
          {
            id: { tvdb: 9001, imdb: "" },
            number: 1,
            is_watched: true,
            watched_at: "2024-03-01T20:00:00.000Z",
          },
        ],
      },
    ],
  },
]);

describe("detectImport", () => {
  it("reconhece o Letterboxd pelos CSVs", () => {
    const r = detectImport(
      {
        "watched.csv":
          "Date,Name,Year,Letterboxd URI\n2024-02-01,Filme B,1999,https://x/b",
      },
      now,
    );
    expect(r.source).toBe("letterboxd");
    expect(r.format).toBe("letterboxd");
    expect(r.items).toHaveLength(1);
  });

  it("reconhece o Bingers pelas colunas, mesmo com ratings.csv", () => {
    const r = detectImport(
      {
        "library.csv":
          "type,title,original_title,year,tvdb_id,tmdb_id,favorite,list_status,added_at,for_later_at,stopped_watching_at,hidden_at\nseries,Série A,,2010,100,1000,false,watching,2024-01-01T00:00:00.000Z,,,",
        "watches.csv":
          "type,title,tvdb_id,tmdb_id,season_number,episode_number,first_watched_at,last_watched_at,plays\nepisode,Série A,100,1000,1,1,2024-05-01T20:00:00.000Z,2024-05-01T20:00:00.000Z,1",
        "ratings.csv":
          "type,title,tvdb_id,tmdb_id,season_number,episode_number,rating,favorite_character,emotions\nepisode,Série A,100,1000,1,1,4.5,,",
      },
      now,
    );
    expect(r.source).toBe("bingers");
    expect(r.format).toBe("bingers");
    expect(r.items.length).toBeGreaterThan(1);
  });

  it("não confunde as notas soltas do Bingers com o Letterboxd", () => {
    expect(() =>
      detectImport(
        {
          "ratings.csv":
            "type,title,tvdb_id,tmdb_id,season_number,episode_number,rating,favorite_character,emotions\nmovie,Filme,,8000,,,3.5,,",
        },
        now,
      ),
    ).toThrow(ImportDetectError);
  });

  it("reconhece o Suite TV pelos NDJSON", () => {
    const r = detectImport(
      {
        "movies.ndjson": JSON.stringify({
          realTmdbId: 5,
          title: "Filme",
          watchedAt: 1709323200000,
          rating: 8,
        }),
        "manifest.json": "{}",
      },
      now,
    );
    expect(r.source).toBe("suitetv");
    expect(r.format).toBe("suitetv");
    expect(r.items).toHaveLength(1);
  });

  it("separa o JSON da extensão (formato 2) do da outra ferramenta (formato 3)", () => {
    const two = detectImport({ "shows.json": shows }, now);
    expect(two.format).toBe("tvtime_json2");
    const three = detectImport(
      {
        "shows.json": shows,
        "activity_history.csv":
          "imdb_id,tvdb_id,type,title,season,episode,is_special,is_watched,watched_at,status,is_watchlisted,rating\n",
      },
      now,
    );
    expect(three.format).toBe("tvtime_json3");
    expect(three.source).toBe("tvtime");
  });

  it("erra com formato desconhecido, vazio e inválido", () => {
    const kind = (texts: Record<string, string>) => {
      try {
        detectImport(texts, now);
      } catch (e) {
        return e instanceof ImportDetectError ? e.kind : "outro";
      }
      return "ok";
    };
    expect(kind({})).toBe("unknown_format");
    expect(kind({ "watched.csv": "Date,Name,Year,Letterboxd URI\n" })).toBe(
      "empty",
    );
    expect(kind({ "shows.json": "{ não é json" })).toBe("invalid");
  });
});

describe("classifyJson e baseName", () => {
  it("classifica JSON de nome desconhecido pelo conteúdo", () => {
    expect(Object.keys(classifyJson(shows))).toEqual(["series.json"]);
    expect(
      Object.keys(classifyJson(JSON.stringify([{ title: "Filme", id: {} }]))),
    ).toEqual(["movies.json"]);
    expect(classifyJson("não é json")).toEqual({});
  });

  it("usa só o nome do arquivo, sem pasta, em minúsculas", () => {
    expect(baseName("GDPR/Likes/Watched.CSV")).toBe("watched.csv");
    expect(baseName("a\\b\\shows.json")).toBe("shows.json");
  });
});
