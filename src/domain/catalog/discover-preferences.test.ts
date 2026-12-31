import { describe, expect, it } from "vitest";
import {
  defaultDiscoverPreferences,
  getDiscoverPreferences,
  resetDiscoverPreferences,
  saveDiscoverPreferences,
  type DiscoverPreferencesRepository,
} from "./discover-preferences";

const ME = { id: "11111111-1111-4111-8111-111111111111" };

function setup(stored?: { order: string[]; hidden: string[] }) {
  const rows = new Map(stored ? [[ME.id, stored]] : []);
  const preferences: DiscoverPreferencesRepository = {
    find: async (userId) => rows.get(userId) ?? null,
    save: async (userId, value) => void rows.set(userId, value),
    remove: async (userId) => void rows.delete(userId),
  };
  return { deps: { preferences }, rows };
}

describe("getDiscoverPreferences", () => {
  it("devolve o padrão sem linha e para visitante", async () => {
    const s = setup();
    expect(await getDiscoverPreferences(s.deps, ME)).toEqual(
      defaultDiscoverPreferences(),
    );
    expect(await getDiscoverPreferences(s.deps, null)).toEqual(
      defaultDiscoverPreferences(),
    );
  });

  it("ignora id desconhecido e põe lista nova no fim, visível", async () => {
    const s = setup({ order: ["now_playing", "antiga"], hidden: ["antiga"] });
    const result = await getDiscoverPreferences(s.deps, ME);
    expect(result.order[0]).toBe("now_playing");
    expect(result.order).toHaveLength(
      defaultDiscoverPreferences().order.length,
    );
    expect(result.hidden).toEqual([]);
  });
});

describe("saveDiscoverPreferences", () => {
  it("grava e devolve a ordem completa", async () => {
    const s = setup();
    const result = await saveDiscoverPreferences(s.deps, ME, {
      order: ["popular"],
      hidden: ["trending"],
    });
    expect(result.ok && result.value.order[0]).toBe("popular");
    expect(s.rows.get(ME.id)).toEqual({
      order: ["popular"],
      hidden: ["trending"],
    });
  });

  it("recusa id desconhecido sem gravar", async () => {
    const s = setup();
    const result = await saveDiscoverPreferences(s.deps, ME, {
      order: ["xyz"],
      hidden: [],
    });
    expect(!result.ok && result.error.code).toBe("INVALID_INPUT");
    expect(s.rows.size).toBe(0);
  });
});

describe("resetDiscoverPreferences", () => {
  it("apaga a linha e devolve o padrão", async () => {
    const s = setup({ order: ["popular"], hidden: ["popular"] });
    expect(await resetDiscoverPreferences(s.deps, ME)).toEqual(
      defaultDiscoverPreferences(),
    );
    expect(s.rows.size).toBe(0);
  });
});
