import { beforeEach, describe, expect, it, vi } from "vitest";

const { getCurrentUser, featureEnabled, match } = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  featureEnabled: vi.fn(),
  match: vi.fn(),
}));

vi.mock("../_auth/session", () => ({ getCurrentUser }));
vi.mock("../_early-access/feature", () => ({ featureEnabled }));
vi.mock("@/infra/catalog", () => ({
  createCatalogDeps: () => ({ provider: {} }),
}));
vi.mock("@/domain/import/match", () => ({ matchImportItems: match }));

import { matchImportBatch, searchImportCatalog } from "./actions";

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

  it("recusa busca curta demais ou id inválido", async () => {
    expect(
      await searchImportCatalog({
        id: "00000000-0000-4000-8000-000000000000",
        query: " a ",
      }),
    ).toMatchObject({ error: { code: "INVALID_INPUT" } });
    expect(await searchImportCatalog({ id: "x", query: "abc" })).toMatchObject({
      error: { code: "INVALID_INPUT" },
    });
  });
});
