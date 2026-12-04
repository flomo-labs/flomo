import { describe, expect, it } from "vitest";
import {
  getAppVersionState,
  initializeAppVersionSeen,
  markAppVersionSeen,
} from "./app-version";
import type { AppVersionSeenRepository } from "./ports";

function fakeRepo(initial: string | null = null) {
  const state = { version: initial };
  const repo: AppVersionSeenRepository = {
    get: async () => state.version,
    markSeen: async (_id, version) => {
      state.version = version;
    },
    initialize: async (_id, version) => {
      state.version ??= version;
    },
  };
  return { repo, state };
}

const user = { id: "u1" };

describe("última versão vista", () => {
  it("devolve a versão atual e a última vista numa chamada", async () => {
    const { repo } = fakeRepo("0.12.4");
    expect(
      await getAppVersionState({ appVersions: repo }, user, "0.13.0"),
    ).toEqual({
      ok: true,
      value: { currentVersion: "0.13.0", lastSeenVersion: "0.12.4" },
    });
  });

  it("conta sem registro volta com lastSeenVersion nulo", async () => {
    const { repo } = fakeRepo();
    expect(
      await getAppVersionState({ appVersions: repo }, user, "0.13.0"),
    ).toEqual({
      ok: true,
      value: { currentVersion: "0.13.0", lastSeenVersion: null },
    });
  });

  it("grava a versão atual como vista", async () => {
    const { repo, state } = fakeRepo("0.12.4");
    const result = await markAppVersionSeen(
      { appVersions: repo },
      user,
      "0.13.0",
    );
    expect(result).toEqual({ ok: true, value: { version: "0.13.0" } });
    expect(state.version).toBe("0.13.0");
  });

  it("a configuração inicial só cria; não altera registro existente", async () => {
    const novo = fakeRepo();
    await initializeAppVersionSeen({ appVersions: novo.repo }, user, "0.13.0");
    expect(novo.state.version).toBe("0.13.0");

    const existente = fakeRepo("0.12.4");
    await initializeAppVersionSeen(
      { appVersions: existente.repo },
      user,
      "0.13.0",
    );
    expect(existente.state.version).toBe("0.12.4");
  });

  it("versão atual ausente ou malformada não lê nem grava", async () => {
    const { repo, state } = fakeRepo("0.12.4");
    for (const bad of [undefined, "", "abc", "1.2"]) {
      for (const run of [
        getAppVersionState,
        markAppVersionSeen,
        initializeAppVersionSeen,
      ]) {
        expect(await run({ appVersions: repo }, user, bad)).toMatchObject({
          ok: false,
          error: { code: "INVALID_VERSION" },
        });
      }
    }
    expect(state.version).toBe("0.12.4");
  });
});
