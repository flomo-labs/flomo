import { describe, expect, it, vi } from "vitest";
import type { ExternalIdMatch } from "@/domain/catalog/ports";
import { cachedFindByExternalId } from "./cached-external-id";

const found: ExternalIdMatch = {
  movies: [{ mediaType: "movie", externalId: "1" }],
  series: [],
  episodes: [],
};
const nothing: ExternalIdMatch = { movies: [], series: [], episodes: [] };

function setup(answer: ExternalIdMatch = found) {
  const saved = new Map<string, ExternalIdMatch>();
  const store = {
    get: vi.fn(async (source: string, id: string) => {
      return saved.get(`${source}:${id}`) ?? null;
    }),
    put: vi.fn(async (source: string, id: string, m: ExternalIdMatch) => {
      saved.set(`${source}:${id}`, m);
    }),
  };
  const find = vi.fn(async () => answer);
  const onError = vi.fn();
  const cached = cachedFindByExternalId(find, store, onError);
  return { cached, find, store, onError };
}

describe("cachedFindByExternalId", () => {
  it("consulta o provedor só na primeira vez", async () => {
    const { cached, find } = setup();
    expect(await cached("imdb_id", "tt0000001")).toEqual(found);
    expect(await cached("imdb_id", "tt0000001")).toEqual(found);
    expect(find).toHaveBeenCalledTimes(1);
  });

  it("não guarda resposta vazia", async () => {
    const { cached, find, store } = setup(nothing);
    await cached("tvdb_id", "10");
    await cached("tvdb_id", "10");
    expect(find).toHaveBeenCalledTimes(2);
    expect(store.put).not.toHaveBeenCalled();
  });

  it("segue no provedor quando o cache falha", async () => {
    const { cached, store, onError } = setup();
    const missing = new Error("relation does not exist");
    store.get.mockRejectedValue(missing);
    store.put.mockRejectedValue(missing);
    expect(await cached("tvdb_id", "10")).toEqual(found);
    expect(onError).toHaveBeenCalledTimes(2);
  });
});
