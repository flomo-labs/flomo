import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  user: vi.fn(),
  restriction: vi.fn(),
  profile: vi.fn(),
  recap: vi.fn(),
  render: vi.fn(),
  renderStory: vi.fn(),
}));
vi.mock("@/app/_auth/session", () => ({ getCurrentUser: mocks.user }));
vi.mock("@/app/_moderation/queries", () => ({
  loadMyRestriction: mocks.restriction,
}));
vi.mock("@/app/_profile/queries", () => ({ getOwnProfile: mocks.profile }));
vi.mock("@/app/_recap/queries", () => ({ loadYearRecap: mocks.recap }));
vi.mock("@/app/_story/render-rewatch-card", () => ({
  renderRewatchCard: mocks.render,
}));

vi.mock("@/app/_story/render-rewatch-story", () => ({
  renderRewatchStory: mocks.renderStory,
}));
vi.mock("@/app/_recap/cast", () => ({ characterCast: async () => [] }));

const { GET } = await import("./route");

const request = (query = "") =>
  new NextRequest(`http://localhost/api/rewatch-card${query}`);

// O freio é por usuário: cada teste usa um id próprio.
let next = 0;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-27T15:00:00Z"));
  vi.resetAllMocks();
  const id = `u${next++}`;
  mocks.user.mockResolvedValue({ id, claims: { sub: id } });
  mocks.restriction.mockResolvedValue(null);
  mocks.profile.mockResolvedValue({ handle: "h" });
  mocks.recap.mockResolvedValue({ year: 2026, profile: { id: "maratona" } });
  mocks.render.mockResolvedValue(new ArrayBuffer(4));
  mocks.renderStory.mockResolvedValue(new ArrayBuffer(4));
});

afterEach(() => vi.useRealTimers());

describe("GET /api/rewatch-card", () => {
  it("devolve o PNG do ano da temporada, fora de cache", async () => {
    const response = await GET(request("?medalha=uma-cor"));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(mocks.recap).toHaveBeenCalledWith(expect.anything(), 2026);
    expect(mocks.render.mock.calls[0][0]).toMatchObject({
      id: "maratona",
      medal: "uma-cor",
      owner: { handle: "h" },
    });
  });

  it("não lê o perfil quando nome e foto ficam escondidos", async () => {
    await GET(request("?nome=0"));
    expect(mocks.profile).not.toHaveBeenCalled();
    expect(mocks.render.mock.calls[0][0]).toMatchObject({
      medal: "original",
      owner: null,
    });
  });

  it("desenha o story pedido, mesmo sem perfil no ano", async () => {
    mocks.recap.mockResolvedValue({
      year: 2026,
      watchTime: { minutes: 90 },
      profile: null,
    });
    expect((await GET(request("?story=hours&notas=0"))).status).toBe(200);
    expect(mocks.renderStory.mock.calls[0][0]).toMatchObject({
      scene: { id: "hours" },
      showRating: false,
    });
  });

  it("recusa story sem dado no ano", async () => {
    expect((await GET(request("?story=versus"))).status).toBe(404);
    expect((await GET(request("?story=opening"))).status).toBe(400);
    expect(mocks.renderStory).not.toHaveBeenCalled();
  });

  it.each([
    ["sem sessão", "", () => mocks.user.mockResolvedValue(null), 401],
    ["com medalha desconhecida", "?medalha=x", () => {}, 400],
    [
      "fora da temporada",
      "",
      () => vi.setSystemTime(new Date("2027-01-11T15:00:00Z")),
      404,
    ],
    [
      "sem perfil no ano",
      "",
      () => mocks.recap.mockResolvedValue({ year: 2026, profile: null }),
      404,
    ],
  ])("recusa %s sem gerar a imagem", async (_name, query, arrange, status) => {
    arrange();
    expect((await GET(request(query))).status).toBe(status);
    expect(mocks.render).not.toHaveBeenCalled();
  });
});
