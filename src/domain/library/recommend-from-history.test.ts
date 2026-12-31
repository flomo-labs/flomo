import { describe, expect, it, vi } from "vitest";
import { CatalogUnavailableError } from "../catalog/ports";
import { fakeDeps } from "../catalog/test-fakes";
import type { SearchItem } from "../catalog/types";
import {
  alsoWatchedFromHistory,
  recommendFromHistory,
} from "./recommend-from-history";
import { USER } from "./test-fakes";

const item = (id: number): SearchItem => ({
  ref: { mediaType: "movie", externalId: String(id) },
  title: `Filme ${id}`,
  originalTitle: `Filme ${id}`,
  originalLanguage: "en",
  releaseDate: null,
  overview: null,
  posterPath: "/p.jpg",
});

// `seeds` são os ids vistos (o uuid do título é o próprio id externo) e
// `lists`, os recomendados de cada um.
function setup({
  seeds,
  lists,
  mine = [],
}: {
  seeds: string[];
  lists: Record<string, number[]>;
  mine?: number[];
}) {
  const fetchShelf = vi.fn(async (query: { externalId?: string }) => {
    const list = lists[query.externalId!];
    if (!list) throw new CatalogUnavailableError("fora do ar");
    return list.map(item);
  });
  const { deps: catalog } = fakeDeps({
    provider: { fetchShelf: fetchShelf as never },
  });
  catalog.store.findTitlesByRefs = async (refs) =>
    refs.map((ref) => ({ ref, id: ref.externalId }));
  catalog.store.readTitle = async (id) =>
    ({
      value: {
        ref: { mediaType: "movie", externalId: id },
        title: { title: `Título ${id}` },
      },
      expiresAt: new Date(),
    }) as never;
  const library = {
    findRecommendationSeeds: async () => seeds,
    findSeenTitleIds: async (_userId: string, ids: readonly string[]) =>
      ids.filter((id) => mine.includes(Number(id))),
  };
  const deps = {
    catalog,
    inLibrary: <T>(run: (d: never) => Promise<T>) => run({ library } as never),
  };
  return { deps, fetchShelf };
}

describe("recommendFromHistory", () => {
  it("devolve os recomendados sem o que a pessoa já tem", async () => {
    const { deps } = setup({
      seeds: ["1"],
      lists: { "1": [10, 11, 12, 13] },
      mine: [11],
    });
    const result = await recommendFromHistory(deps, USER);
    expect(result?.seedTitle).toBe("Título 1");
    expect(result?.items.map((i) => i.ref.externalId)).toEqual([
      "10",
      "12",
      "13",
    ]);
  });

  it("passa ao próximo quando a lista é curta ou o provedor falha", async () => {
    const { deps, fetchShelf } = setup({
      seeds: ["1", "2", "3"],
      lists: { "2": [10, 11], "3": [20, 21, 22] },
    });
    const result = await recommendFromHistory(deps, USER);
    expect(result?.seedTitle).toBe("Título 3");
    expect(fetchShelf).toHaveBeenCalledTimes(3);
  });

  it("sem histórico, não consulta o provedor", async () => {
    const { deps, fetchShelf } = setup({ seeds: [], lists: {} });
    expect(await recommendFromHistory(deps, USER)).toBeNull();
    expect(fetchShelf).not.toHaveBeenCalled();
  });
});

describe("alsoWatchedFromHistory", () => {
  const titles = (ids: string[]) =>
    ids.map((titleId) => ({
      titleId,
      name: titleId,
      posterPath: "/p.jpg",
      mediaType: "movie" as const,
    }));

  it("tira o que a pessoa já tem e passa ao próximo se sobrar pouco", async () => {
    const { deps } = setup({ seeds: ["1", "2"], lists: {}, mine: [11] });
    const result = await alsoWatchedFromHistory(
      {
        ...deps,
        alsoWatched: async (id) =>
          titles(id === "1" ? ["10", "11", "12"] : ["11", "20", "21", "22"]),
      },
      USER,
    );
    expect(result?.seedTitle).toBe("Título 2");
    expect(result?.items.map((i) => i.titleId)).toEqual(["20", "21", "22"]);
  });
});
