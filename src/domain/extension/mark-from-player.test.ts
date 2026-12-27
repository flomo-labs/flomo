import { describe, expect, it, vi } from "vitest";
import type { CatalogDeps } from "../catalog/ports";
import type { SearchItem } from "../catalog/types";
import type { LibraryRepository } from "../library/ports";
import { markFromPlayer } from "./mark-from-player";

const item = (id: string, title: string, year: number): SearchItem => ({
  ref: { mediaType: "movie", externalId: id },
  title,
  originalTitle: title,
  originalLanguage: "en",
  releaseDate: `${year}-01-01`,
  overview: null,
  posterPath: null,
});

// Só o que a correspondência usa. A marcação em si é coberta em
// library/mark-watched.test.ts e no teste da rota.
function deps(items: SearchItem[], runtimes: Record<string, number> = {}) {
  const inLibrary = vi.fn();
  const catalog = {
    provider: {
      search: vi.fn(async () => ({
        page: 1,
        totalPages: 1,
        totalResults: items.length,
        items,
      })),
    },
    store: {
      findTitleByRef: vi.fn(async (ref: { externalId: string }) => ({
        id: ref.externalId,
      })),
      readTitle: vi.fn(async (id: string) => ({
        value: {
          title: { id, runtime: runtimes[id] ?? null },
          ref: { mediaType: "movie", externalId: id },
        },
        expiresAt: new Date("2100-01-01"),
      })),
    },
    now: () => new Date(),
    background: () => {},
  } as unknown as CatalogDeps;
  return {
    catalog,
    inLibrary: inLibrary as unknown as <T>(
      fn: (library: LibraryRepository) => Promise<T>,
    ) => Promise<T>,
    spy: inLibrary,
    now: () => new Date(),
  };
}

const user = { id: "u" };
const ask = { mediaType: "movie", title: "Matador de Aluguel" };

describe("markFromPlayer", () => {
  it("com nomes iguais não marca e ordena pela duração", async () => {
    const d = deps(
      [
        item("1", "Matador de Aluguel", 1989),
        item("2", "Matador De Aluguel", 2024),
        item("3", "Outro filme", 2024),
      ],
      { "1": 114, "2": 121 },
    );
    const result = await markFromPlayer(d, user, {
      ...ask,
      durationSeconds: 7405,
    });
    expect(result).toMatchObject({
      ok: true,
      value: {
        status: "ambiguous",
        candidates: [
          { year: 2024, runtime: 121 },
          { year: 1989, runtime: 114 },
        ],
      },
    });
    expect(d.spy).not.toHaveBeenCalled();
  });

  it("sem título de mesmo nome não marca", async () => {
    const d = deps([item("3", "Outro filme", 2024)]);
    const result = await markFromPlayer(d, user, ask);
    expect(result).toMatchObject({ ok: false, error: { code: "NO_MATCH" } });
    expect(d.spy).not.toHaveBeenCalled();
  });

  it("recusa série sem episódio e título escolhido de outro tipo", async () => {
    const d = deps([]);
    for (const body of [
      { mediaType: "tv", title: "X", season: 1 },
      { ...ask, ref: { mediaType: "tv", externalId: "1" } },
    ]) {
      expect(await markFromPlayer(d, user, body)).toMatchObject({
        ok: false,
        error: { code: "INVALID_INPUT" },
      });
    }
  });
});
