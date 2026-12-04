import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { getCurrentUser, withUser, repo } = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  withUser: vi.fn(),
  repo: {
    get: vi.fn(),
    markSeen: vi.fn(),
    initialize: vi.fn(),
  },
}));

vi.mock("@/infra/db/client", () => ({ withUser }));
vi.mock("@/infra/db/app-version-seen-repository", () => ({
  createAppVersionSeenRepository: vi.fn(() => repo),
}));
vi.mock("../_auth/session", () => ({ getCurrentUser }));

import { loadAppVersionState, markCurrentVersionSeen } from "./actions";

describe("última versão vista: ações do servidor", () => {
  beforeEach(() => {
    withUser.mockReset();
    withUser.mockImplementation((_claims, fn) => fn({}));
    for (const fn of Object.values(repo)) fn.mockReset();
    vi.stubEnv("NEXT_PUBLIC_APP_VERSION", "0.13.0");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("visitante recebe UNAUTHENTICATED e o banco nem é aberto", async () => {
    getCurrentUser.mockResolvedValue(null);
    for (const result of [
      await loadAppVersionState(),
      await markCurrentVersionSeen(),
    ]) {
      expect(!result.ok && result.error.code).toBe("UNAUTHENTICATED");
    }
    expect(withUser).not.toHaveBeenCalled();
  });

  it("lê com uma chamada a versão atual (do servidor) e a última vista", async () => {
    getCurrentUser.mockResolvedValue({ id: "u1", claims: {} });
    repo.get.mockResolvedValue("0.12.4");
    expect(await loadAppVersionState()).toEqual({
      ok: true,
      value: { currentVersion: "0.13.0", lastSeenVersion: "0.12.4" },
    });
    expect(repo.get).toHaveBeenCalledWith("u1");
  });

  it("grava sempre a versão do servidor, para o usuário logado", async () => {
    getCurrentUser.mockResolvedValue({ id: "u1", claims: {} });
    expect(await markCurrentVersionSeen()).toEqual({
      ok: true,
      value: { version: "0.13.0" },
    });
    expect(repo.markSeen).toHaveBeenCalledWith("u1", "0.13.0");
  });

  it("sem versão configurada, não grava", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_VERSION", "");
    getCurrentUser.mockResolvedValue({ id: "u1", claims: {} });
    expect(await markCurrentVersionSeen()).toMatchObject({
      ok: false,
      error: { code: "INVALID_VERSION" },
    });
    expect(repo.markSeen).not.toHaveBeenCalled();
  });
});
