import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fail, ok } from "@/domain/result";

const mocks = vi.hoisted(() => ({ resolve: vi.fn(), mark: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("@/infra/db/client", () => ({ getDb: () => ({}), withUser: vi.fn() }));
vi.mock("@/infra/db/extension-token-repository", () => ({
  resolveExtensionToken: mocks.resolve,
}));
vi.mock("@/infra/db/library-repository", () => ({
  createLibraryRepository: vi.fn(),
}));
vi.mock("@/infra/catalog", () => ({ createCatalogDeps: vi.fn() }));
vi.mock("@/domain/extension/mark-from-player", () => ({
  markFromPlayer: mocks.mark,
}));
vi.mock("../../../_moderation/queries", () => ({ loadMyRestriction: vi.fn() }));

import { POST } from "./route";

const TOKEN = `flomo_ext_${"a".repeat(43)}`;

const request = (authorization?: string) =>
  new NextRequest("http://localhost/api/extensao/assistidos", {
    method: "POST",
    headers: authorization ? { authorization } : {},
    body: "{}",
  });

describe("POST /api/extensao/assistidos", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.resolve.mockResolvedValue("dono");
  });

  it("recusa sem token, com formato errado e com token revogado", async () => {
    for (const header of [undefined, "Bearer outro", `Basic ${TOKEN}`]) {
      expect((await POST(request(header))).status).toBe(401);
    }
    expect(mocks.resolve).not.toHaveBeenCalled();
    mocks.resolve.mockResolvedValue(null);
    expect((await POST(request(`Bearer ${TOKEN}`))).status).toBe(401);
    expect(mocks.mark).not.toHaveBeenCalled();
  });

  it("marca como o dono do token, sem mandar o valor ao banco", async () => {
    mocks.mark.mockResolvedValue(ok({ status: "marked" }));
    const response = await POST(request(`Bearer ${TOKEN}`));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "marked" });
    expect(mocks.resolve.mock.calls[0][1]).toMatch(/^[0-9a-f]{64}$/);
    expect(mocks.mark.mock.calls[0][1]).toEqual({ id: "dono" });
  });

  it("traduz a falha e a conta banida", async () => {
    mocks.mark.mockResolvedValue(fail("NO_MATCH", "Não achei."));
    expect((await POST(request(`Bearer ${TOKEN}`))).status).toBe(404);

    mocks.mark.mockRejectedValue({ cause: { code: "SN001" } });
    expect((await POST(request(`Bearer ${TOKEN}`))).status).toBe(403);
  });
});
