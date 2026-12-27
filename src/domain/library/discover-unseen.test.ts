import { describe, expect, it, vi } from "vitest";
import { CatalogUnavailableError } from "../catalog/ports";
import { fakeDeps } from "../catalog/test-fakes";
import type { SearchItem } from "../catalog/types";
import { discoverUnseen } from "./discover-unseen";
import { USER } from "./test-fakes";

const item = (id: number): SearchItem => ({
  ref: { mediaType: "movie", externalId: String(id) },
  title: `Filme ${id}`,
  originalTitle: `Filme ${id}`,
  originalLanguage: "en",
  releaseDate: null,
  overview: null,
  posterPath: null,
});

const range = (from: number, count: number) =>
  Array.from({ length: count }, (_, i) => item(from + i));

// Catálogo de `totalPages` páginas de 20 filmes, em que os de id em `seen` já
// foram vistos. O uuid do título é o próprio id externo.
function setup({
  seen = [],
  totalPages = 10,
}: { seen?: number[]; totalPages?: number } = {}) {
  const discover = vi.fn(async (query: { page: number }) => ({
    page: query.page,
    totalPages,
    totalResults: totalPages * 20,
    items: range((query.page - 1) * 20 + 1, 20),
  }));
  const { deps: catalog } = fakeDeps({ provider: { discover } });
  catalog.store.findTitlesByRefs = async (refs) =>
    refs.map((ref) => ({ ref, id: ref.externalId }));
  const findSeenTitleIds = vi.fn(
    async (_userId: string, ids: readonly string[]) =>
      ids.filter((id) => seen.includes(Number(id))),
  );
  const deps = {
    catalog,
    inLibrary: <T>(run: (d: never) => Promise<T>) =>
      run({ library: { findSeenTitleIds } } as never),
  };
  return { deps, discover, findSeenTitleIds };
}

const idsOf = (items: SearchItem[]) =>
  items.map((i) => Number(i.ref.externalId));

describe("discoverUnseen", () => {
  it("sem nada visto, devolve a página como veio", async () => {
    const { deps, discover } = setup();
    const result = await discoverUnseen(deps, USER, {});
    expect(result).toMatchObject({
      ok: true,
      value: {
        page: 1,
        nextPage: 2,
        totalPages: 10,
        totalResults: 200,
        cut: false,
      },
    });
    expect(result.ok && result.value.items).toHaveLength(20);
    expect(discover).toHaveBeenCalledTimes(1);
  });

  it("tira o que o usuário já viu e completa com a página seguinte", async () => {
    const { deps, discover, findSeenTitleIds } = setup({ seen: [1, 2, 25] });
    const result = await discoverUnseen(deps, USER, {});
    expect(result.ok && idsOf(result.value.items)).toEqual(
      idsOf(range(3, 38)).filter((id) => id !== 25),
    );
    expect(result.ok && result.value.nextPage).toBe(3);
    expect(result.ok && result.value.cut).toBe(true);
    expect(discover).toHaveBeenCalledTimes(2);
    expect(findSeenTitleIds).toHaveBeenCalledWith(USER.id, expect.any(Array));
  });

  it("para no teto de páginas mesmo sem completar", async () => {
    const { deps, discover } = setup({ seen: idsOf(range(1, 60)) });
    const result = await discoverUnseen(deps, USER, { page: 1 });
    expect(result).toMatchObject({
      ok: true,
      value: { items: [], nextPage: 4 },
    });
    expect(discover).toHaveBeenCalledTimes(3);
  });

  it("na última página não há próxima", async () => {
    const { deps, discover } = setup({ seen: [1], totalPages: 1 });
    const result = await discoverUnseen(deps, USER, {});
    expect(result.ok && result.value.items).toHaveLength(19);
    expect(result.ok && result.value.nextPage).toBeNull();
    expect(discover).toHaveBeenCalledTimes(1);
  });

  it("o cache do catálogo é o mesmo de quem não usa a opção", async () => {
    const { deps, discover } = setup({ seen: [1] });
    await discoverUnseen(deps, USER, {});
    const calls = discover.mock.calls.length;
    const again = setup();
    await discoverUnseen(
      { ...deps, inLibrary: again.deps.inLibrary },
      USER,
      {},
    );
    // Outra pessoa, mesmos filtros: nada novo é pedido ao provedor.
    expect(discover).toHaveBeenCalledTimes(calls);
  });

  it("catálogo fora do ar no meio devolve o que já veio", async () => {
    const { deps, discover } = setup({ seen: [1] });
    discover.mockImplementationOnce(async () => ({
      page: 1,
      totalPages: 10,
      totalResults: 200,
      items: range(1, 5),
    }));
    discover.mockRejectedValueOnce(new CatalogUnavailableError("fora"));
    const result = await discoverUnseen(deps, USER, {});
    expect(result.ok && idsOf(result.value.items)).toEqual([2, 3, 4, 5]);
    expect(result.ok && result.value.nextPage).toBe(2);
  });

  it("entrada inválida e catálogo fora do ar já na primeira página falham", async () => {
    const { deps, discover } = setup();
    expect(await discoverUnseen(deps, USER, { page: 21 })).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT" },
    });
    discover.mockRejectedValueOnce(new CatalogUnavailableError("fora"));
    expect(await discoverUnseen(deps, USER, {})).toMatchObject({
      ok: false,
      error: { code: "CATALOG_UNAVAILABLE" },
    });
  });
});
