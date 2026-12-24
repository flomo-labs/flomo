import { describe, expect, it, vi } from "vitest";

const { withUser, getCurrentUser } = vi.hoisted(() => ({
  withUser: vi.fn(),
  getCurrentUser: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/infra/db/client", () => ({ withUser }));
vi.mock("@/infra/db/library-repository", () => ({
  createLibraryRepository: vi.fn(),
}));
vi.mock("@/infra/catalog", () => ({
  createCatalogDeps: vi.fn(),
  allowProviderFetch: vi.fn(),
}));
vi.mock("./library-refs-deps", () => ({ libraryRefsDeps: vi.fn() }));
vi.mock("../_auth/session", () => ({ getCurrentUser }));
vi.mock("../_moderation/queries", () => ({
  loadMyRestriction: vi.fn(async () => ({ kind: "banned", endsAt: null })),
}));

import { markEpisode } from "./actions";

describe("ações da biblioteca de conta banida (#815)", () => {
  it("devolve ACCOUNT_RESTRICTED quando o banco recusa", async () => {
    getCurrentUser.mockResolvedValue({ id: "user-a", claims: {} });
    withUser.mockRejectedValue(
      Object.assign(new Error("account banned"), { code: "SN001" }),
    );
    await expect(markEpisode({})).resolves.toEqual({
      ok: false,
      error: { code: "ACCOUNT_RESTRICTED", message: "Sua conta foi banida." },
    });
  });
});
