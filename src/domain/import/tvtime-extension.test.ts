import { describe, expect, it } from "vitest";
import { parseTvTimeExtension } from "./tvtime-extension";

// Amostras sintéticas: nenhum dado real de pessoa.
const now = new Date("2026-12-01T00:00:00Z");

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

    const series = parseTvTimeExtension({
      seriesJson: JSON.stringify([
        {
          id: { tvdb: 11 },
          title: "Série",
          status: "stopped",
          seasons: [
            {
              number: 1,
              episodes: [
                {
                  id: { tvdb: 99 },
                  number: 2,
                  is_watched: true,
                  watched_at: "2024-01-01T10:00:00Z",
                },
              ],
            },
          ],
        },
      ]),
      now,
    });
    expect(series.items[0]).toMatchObject({ kind: "series", state: "dropped" });
    expect(series.items[1]).toMatchObject({
      kind: "episode",
      seriesTvdb: 11,
      season: 1,
      number: 2,
    });
  });
});
