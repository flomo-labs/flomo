import { beforeEach, describe, expect, it, vi } from "vitest";

const { captureException, readEpisodes, readTitleEpisodes } = vi.hoisted(
  () => ({
    captureException: vi.fn(),
    readEpisodes: vi.fn(),
    readTitleEpisodes: vi.fn(),
  }),
);

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@sentry/nextjs", () => ({ captureException }));
vi.mock("@/infra/catalog", () => ({
  createCatalogDeps: () => ({ store: { readEpisodes, readTitleEpisodes } }),
}));

import { listSeasonEpisodes, listTitleEpisodes } from "./gateway";

const TITLE_ID = "b42f71cc-e4bb-4d22-a651-33d511bef504";

describe("listSeasonEpisodes (gateway)", () => {
  beforeEach(() => {
    captureException.mockClear();
    readEpisodes.mockReset();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("devolve os episódios quando a leitura funciona", async () => {
    readEpisodes.mockResolvedValue([{ id: "e1", episodeNumber: 1 }]);
    const result = await listSeasonEpisodes(TITLE_ID, 1);
    expect(result).toMatchObject({ ok: true });
    expect(captureException).not.toHaveBeenCalled();
  });

  it("devolve falha, e reporta ao Sentry, quando o banco dá timeout", async () => {
    const error = new Error("canceling statement due to statement timeout");
    readEpisodes.mockRejectedValue(error);
    const result = await listSeasonEpisodes(TITLE_ID, 1);
    expect(result).toMatchObject({
      ok: false,
      error: { code: "CATALOG_UNAVAILABLE" },
    });
    expect(captureException).toHaveBeenCalledWith(error);
  });
});

describe("listTitleEpisodes (gateway)", () => {
  beforeEach(() => {
    captureException.mockClear();
    readTitleEpisodes.mockReset();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("devolve os episódios de todas as temporadas", async () => {
    readTitleEpisodes.mockResolvedValue({
      1: [{ id: "e1", episodeNumber: 1 }],
    });
    const result = await listTitleEpisodes(TITLE_ID);
    expect(result).toMatchObject({ ok: true, value: { 1: [{ id: "e1" }] } });
  });

  it("devolve falha, e reporta ao Sentry, quando o banco falha", async () => {
    const error = new Error("canceling statement due to statement timeout");
    readTitleEpisodes.mockRejectedValue(error);
    const result = await listTitleEpisodes(TITLE_ID);
    expect(result).toMatchObject({
      ok: false,
      error: { code: "CATALOG_UNAVAILABLE" },
    });
    expect(captureException).toHaveBeenCalledWith(error);
  });
});
