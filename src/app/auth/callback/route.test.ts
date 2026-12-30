import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const auth = { completeRecovery: vi.fn(), completeSignIn: vi.fn() };

vi.mock("../../_auth/session", () => ({
  getRequestAuth: async () => auth,
  toCurrentUser: () => null,
}));
vi.mock("../../_auth/site-url", () => ({
  resolveSiteUrl: () => "https://flomo.test",
}));
vi.mock("../../_profile/queries", () => ({ destinationAfterLogin: vi.fn() }));

import { GET } from "./route";

async function location(query: string) {
  const response = await GET(
    new NextRequest(`https://flomo.test/auth/callback?${query}`),
  );
  return response.headers.get("location");
}

beforeEach(() => {
  auth.completeRecovery.mockReset().mockResolvedValue(null);
  auth.completeSignIn.mockReset().mockResolvedValue(null);
});

describe("GET /auth/callback com token de redefinição", () => {
  it("troca o token e leva à senha nova, ignorando outro destino", async () => {
    expect(await location("token_hash=abc&type=recovery&next=/perfil")).toBe(
      "https://flomo.test/redefinir-senha",
    );
    expect(auth.completeRecovery).toHaveBeenCalledWith("abc");
  });

  it("não aceita o token com outro tipo", async () => {
    await location("token_hash=abc&type=magiclink");
    expect(auth.completeRecovery).not.toHaveBeenCalled();
  });
});
