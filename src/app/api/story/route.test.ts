import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  user: vi.fn(),
  enabled: vi.fn(),
  restriction: vi.fn(),
  card: vi.fn(),
  render: vi.fn(),
}));
vi.mock("@/app/_auth/session", () => ({ getCurrentUser: mocks.user }));
vi.mock("@/app/_early-access/feature", () => ({
  featureEnabled: mocks.enabled,
}));
vi.mock("@/app/_moderation/queries", () => ({
  loadMyRestriction: mocks.restriction,
}));
vi.mock("@/app/_story/render-story", () => ({ renderStory: mocks.render }));
vi.mock("@/domain/story/get-story-card", () => ({ getStoryCard: mocks.card }));
vi.mock("@/infra/db/client", () => ({
  withUser: (_claims: unknown, run: (tx: unknown) => unknown) => run({}),
}));

const { GET } = await import("./route");

const request = (query = "") =>
  new NextRequest(`http://localhost/api/story${query}`);

// O freio é por usuário: cada teste usa um id próprio.
let next = 0;

beforeEach(() => {
  vi.resetAllMocks();
  const id = `u${next++}`;
  mocks.user.mockResolvedValue({ id, claims: { sub: id } });
  mocks.enabled.mockResolvedValue(true);
  mocks.restriction.mockResolvedValue(null);
  mocks.card.mockResolvedValue({ ok: true, value: {} });
  mocks.render.mockResolvedValue(new ArrayBuffer(4));
});

describe("GET /api/story", () => {
  it("devolve o PNG fora de cache compartilhado", async () => {
    const response = await GET(request("?episodio=e&modelo=tela-cheia&nota=0"));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(mocks.card.mock.calls[0][2]).toEqual({
      titleId: undefined,
      episodeId: "e",
      model: "tela-cheia",
      showRating: false,
      showDate: true,
    });
  });

  it.each([
    ["sem sessão", () => mocks.user.mockResolvedValue(null), 401],
    ["sem a funcionalidade", () => mocks.enabled.mockResolvedValue(false), 404],
    [
      "com a conta banida",
      () => mocks.restriction.mockResolvedValue({ kind: "banned" }),
      403,
    ],
  ])("recusa %s sem gerar a imagem", async (_name, arrange, status) => {
    arrange();
    const response = await GET(request("?titulo=t"));
    expect(response.status).toBe(status);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(mocks.render).not.toHaveBeenCalled();
  });

  it("traduz o que não foi assistido em 404", async () => {
    mocks.card.mockResolvedValue({
      ok: false,
      error: { code: "NOT_WATCHED", message: "x" },
    });
    expect((await GET(request("?titulo=t"))).status).toBe(404);
  });

  it("responde 503 quando a imagem falha", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.render.mockRejectedValue(new Error("x"));
    expect((await GET(request("?titulo=t"))).status).toBe(503);
  });
});
