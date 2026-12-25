import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadUpcomingMonth } from "./upcoming-actions";

const getCurrentUser = vi.hoisted(() => vi.fn());
const withUser = vi.hoisted(() => vi.fn());

vi.mock("../_auth/session", () => ({ getCurrentUser }));
vi.mock("@/infra/db/client", () => ({ withUser }));
vi.mock("next-intl/server", () => ({ getTranslations: vi.fn() }));

describe("loadUpcomingMonth", () => {
  beforeEach(() => vi.clearAllMocks());

  it.each([null, 202612, "2026-13", "2026-1", "2026-12-01", "abc"])(
    "recusa o mês %s sem ler o banco",
    async (month) => {
      expect(await loadUpcomingMonth(month)).toBeNull();
      expect(getCurrentUser).not.toHaveBeenCalled();
    },
  );

  it("não lê nada sem login", async () => {
    getCurrentUser.mockResolvedValue(null);
    expect(await loadUpcomingMonth("2026-12")).toBeNull();
    expect(withUser).not.toHaveBeenCalled();
  });
});
