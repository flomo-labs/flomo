import { beforeEach, describe, expect, it, vi } from "vitest";

const { getCurrentUser, featureEnabled, match, findPending, searchCatalog } =
  vi.hoisted(() => ({
    getCurrentUser: vi.fn(),
    featureEnabled: vi.fn(),
    match: vi.fn(),
    findPending: vi.fn(),
    searchCatalog: vi.fn(),
  }));

const { revalidatePath } = vi.hoisted(() => ({ revalidatePath: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("../_auth/session", () => ({ getCurrentUser }));
vi.mock("server-only", () => ({}));
vi.mock("../_early-access/feature", () => ({ featureEnabled }));
vi.mock("../_early-access/feedback", () => ({ recordFeatureUsage: vi.fn() }));
vi.mock("@/infra/catalog", () => ({
  createCatalogDeps: () => ({ provider: {} }),
}));
vi.mock("@/infra/db/client", () => ({
  withUser: (_claims: unknown, fn: (tx: unknown) => unknown) => fn({}),
}));
vi.mock("@/infra/db/import-repository", () => ({
  createImportRepository: () => ({ findPending }),
}));
vi.mock("../_catalog/gateway", () => ({ searchCatalog }));
vi.mock("@/domain/import/match", () => ({ matchImportItems: match }));

import {
  matchImportBatch,
  resolveImportPending,
  searchImportCatalog,
  syncImportViews,
} from "./actions";

const item = {
  kind: "series",
  tvdb: 1,
  title: "Série",
  state: null,
};

describe("matchImportBatch", () => {
  beforeEach(() => {
    getCurrentUser.mockReset().mockResolvedValue({ id: "u1", claims: {} });
    featureEnabled.mockReset().mockResolvedValue(true);
    match.mockReset().mockResolvedValue([]);
  });

  it("visitante recebe UNAUTHENTICATED", async () => {
    getCurrentUser.mockResolvedValue(null);
    expect(await matchImportBatch([item])).toMatchObject({
      ok: false,
      error: { code: "UNAUTHENTICATED" },
    });
    expect(match).not.toHaveBeenCalled();
  });

  it("sem acesso antecipado, recusa antes de olhar o lote", async () => {
    featureEnabled.mockResolvedValue(false);
    expect(await matchImportBatch([item])).toMatchObject({
      error: { code: "FEATURE_DISABLED" },
    });
    expect(match).not.toHaveBeenCalled();
  });

  it("lote inválido ou grande demais é recusado", async () => {
    expect(await matchImportBatch([{ kind: "x" }])).toMatchObject({
      error: { code: "INVALID_INPUT" },
    });
    const big = Array.from({ length: 101 }, () => item);
    expect(await matchImportBatch(big)).toMatchObject({
      error: { code: "INVALID_INPUT" },
    });
  });

  it("lote válido é casado", async () => {
    expect(await matchImportBatch([item])).toEqual({ ok: true, value: [] });
    expect(match).toHaveBeenCalledOnce();
  });

  it("falha do catálogo vira CATALOG_UNAVAILABLE", async () => {
    match.mockRejectedValue(new Error("x"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await matchImportBatch([item])).toMatchObject({
      error: { code: "CATALOG_UNAVAILABLE" },
    });
  });
});

describe("searchImportCatalog", () => {
  beforeEach(() => {
    getCurrentUser.mockReset().mockResolvedValue({ id: "u1", claims: {} });
    featureEnabled.mockReset().mockResolvedValue(true);
  });

  it("visitante recebe UNAUTHENTICATED", async () => {
    getCurrentUser.mockResolvedValue(null);
    expect(
      await searchImportCatalog({
        id: "00000000-0000-4000-8000-000000000000",
        query: "abc",
      }),
    ).toMatchObject({ ok: false, error: { code: "UNAUTHENTICATED" } });
  });

  it("recusa busca vazia ou id inválido", async () => {
    expect(
      await searchImportCatalog({
        id: "00000000-0000-4000-8000-000000000000",
        query: "   ",
      }),
    ).toMatchObject({ error: { code: "INVALID_INPUT" } });
    expect(await searchImportCatalog({ id: "x", query: "abc" })).toMatchObject({
      error: { code: "INVALID_INPUT" },
    });
  });

  const ID = "00000000-0000-4000-8000-000000000000";
  const pendingRow = (over = {}) => ({
    id: ID,
    kind: "movie",
    resolution: "pending",
    ...over,
  });

  it("pendência de outro usuário ou inexistente não busca", async () => {
    findPending.mockReset().mockResolvedValue(null);
    expect(await searchImportCatalog({ id: ID, query: "abc" })).toMatchObject({
      error: { code: "PENDING_NOT_FOUND" },
    });
    expect(searchCatalog).not.toHaveBeenCalled();
  });

  it("pendência já resolvida não busca", async () => {
    findPending
      .mockReset()
      .mockResolvedValue(pendingRow({ resolution: "confirmed" }));
    expect(await searchImportCatalog({ id: ID, query: "abc" })).toMatchObject({
      error: { code: "PENDING_RESOLVED" },
    });
  });

  it("busca pelo caso de uso do catálogo com o tipo da pendência", async () => {
    findPending.mockReset().mockResolvedValue(pendingRow({ kind: "episode" }));
    searchCatalog.mockReset().mockResolvedValue({
      ok: true,
      value: {
        items: [
          {
            ref: { mediaType: "tv", externalId: "5" },
            title: "Série",
            originalTitle: "Show",
            posterPath: null,
            releaseDate: null,
            overview: "x",
          },
        ],
      },
    });
    const r = await searchImportCatalog({ id: ID, query: "abc" });
    expect(searchCatalog).toHaveBeenCalledWith({
      query: "abc",
      page: 1,
      mediaType: "tv",
    });
    expect(r).toMatchObject({
      ok: true,
      value: [{ title: "Série", originalTitle: "Show" }],
    });
  });

  it("busca um título de um caractere só", async () => {
    findPending.mockReset().mockResolvedValue(pendingRow());
    searchCatalog
      .mockReset()
      .mockResolvedValue({ ok: true, value: { items: [] } });
    expect(await searchImportCatalog({ id: ID, query: " M " })).toEqual({
      ok: true,
      value: [],
    });
    expect(searchCatalog).toHaveBeenCalledWith({
      query: "M",
      page: 1,
      mediaType: "movie",
    });
  });

  it("catálogo fora do ar vira CATALOG_UNAVAILABLE", async () => {
    findPending.mockReset().mockResolvedValue(pendingRow());
    searchCatalog
      .mockReset()
      .mockResolvedValue({ ok: false, error: { code: "CATALOG_UNAVAILABLE" } });
    expect(await searchImportCatalog({ id: ID, query: "abc" })).toMatchObject({
      error: { code: "CATALOG_UNAVAILABLE" },
    });
  });
});

describe("resolveImportPending com título da busca", () => {
  const ID = "00000000-0000-4000-8000-000000000000";
  beforeEach(() => {
    getCurrentUser.mockReset().mockResolvedValue({ id: "u1", claims: {} });
    featureEnabled.mockReset().mockResolvedValue(true);
    findPending.mockReset().mockResolvedValue({
      id: ID,
      batchId: "b1",
      kind: "movie",
      resolution: "pending",
      candidates: [],
      preselected: { mediaType: "movie", externalId: "1" },
    });
  });

  it("sem título não cai no pré-selecionado", async () => {
    expect(
      await resolveImportPending({ id: ID, action: "confirm_other" }),
    ).toMatchObject({ error: { code: "NO_CANDIDATE" } });
  });

  it("título de tipo errado é recusado", async () => {
    expect(
      await resolveImportPending({
        id: ID,
        action: "confirm_other",
        ref: { mediaType: "tv", externalId: "7" },
      }),
    ).toMatchObject({ error: { code: "NO_CANDIDATE" } });
  });
});

describe("syncImportViews", () => {
  beforeEach(() => {
    getCurrentUser.mockReset().mockResolvedValue({ id: "u1", claims: {} });
    featureEnabled.mockReset().mockResolvedValue(true);
    revalidatePath.mockReset();
  });

  it("revalida as telas que mostram a biblioteca", async () => {
    expect(await syncImportViews()).toMatchObject({ ok: true });
    expect(revalidatePath.mock.calls.map((c) => c[0])).toEqual([
      "/titulo/[id]",
      "/seguintes",
      "/biblioteca",
    ]);
  });

  it("visitante não revalida nada", async () => {
    getCurrentUser.mockResolvedValue(null);
    expect(await syncImportViews()).toMatchObject({
      error: { code: "UNAUTHENTICATED" },
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
