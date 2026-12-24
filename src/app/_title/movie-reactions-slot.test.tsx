import { beforeEach, describe, expect, it, vi } from "vitest";

const getLibraryState = vi.fn();
vi.mock("../_library/state", () => ({
  getLibraryState: (...a: unknown[]) => getLibraryState(...a),
}));
vi.mock("../_reactions/reactions-section", () => ({
  ReactionsSection: () => "painel",
}));

import { MovieReactionsSlot } from "./movie-reactions-slot";

beforeEach(() => getLibraryState.mockReset());

describe("MovieReactionsSlot (#928)", () => {
  it("visitante: sem painel", async () => {
    getLibraryState.mockResolvedValue({ kind: "anonymous" });
    expect(await MovieReactionsSlot({ titleId: "t1" })).toBeNull();
  });

  it("filme não visto: painel oculto", async () => {
    getLibraryState.mockResolvedValue({
      kind: "ok",
      state: { watched: [] },
    });
    expect(await MovieReactionsSlot({ titleId: "t1" })).toBeNull();
  });

  it("filme visto: painel visível", async () => {
    getLibraryState.mockResolvedValue({
      kind: "ok",
      state: { watched: [{ episodeId: null }] },
    });
    expect(await MovieReactionsSlot({ titleId: "t1" })).not.toBeNull();
  });
});
