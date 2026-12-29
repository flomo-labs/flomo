import { describe, expect, it, vi } from "vitest";
import {
  listTitleGenres,
  setTitleGenre,
  type GenreCorrectionRepository,
} from "./genre-corrections";

const titleId = "4b6f2c1e-8a53-4f0a-9d7e-2c1b5a9e7f10";
const genreId = "9a1d3e57-2b44-4c8a-8f16-6d0e7b3c5a21";

function repo(over: Partial<GenreCorrectionRepository> = {}) {
  return {
    isAdmin: vi.fn(async () => true),
    listTitleGenres: vi.fn(async () => []),
    setTitleGenre: vi.fn(async () => "ok" as const),
    ...over,
  };
}

describe("correção de gêneros", () => {
  it("quem não é admin não lista nem muda", async () => {
    const corrections = repo({ isAdmin: vi.fn(async () => false) });
    for (const result of [
      await listTitleGenres({ corrections }, { titleId }),
      await setTitleGenre({ corrections }, { titleId, genreId, present: true }),
    ]) {
      expect(result).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
    }
    expect(corrections.setTitleGenre).not.toHaveBeenCalled();
    expect(corrections.listTitleGenres).not.toHaveBeenCalled();
  });

  it("recusa entrada inválida sem tocar no banco", async () => {
    const corrections = repo();
    expect(
      await setTitleGenre({ corrections }, { titleId, genreId: "drama" }),
    ).toMatchObject({ ok: false, error: { code: "INVALID_INPUT" } });
    expect(
      await listTitleGenres({ corrections }, { titleId: "1" }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT" },
    });
    expect(corrections.setTitleGenre).not.toHaveBeenCalled();
  });

  it("título ou gênero inexistente dá NOT_FOUND", async () => {
    const corrections = repo({
      listTitleGenres: vi.fn(async () => null),
      setTitleGenre: vi.fn(async () => "not_found" as const),
    });
    for (const result of [
      await listTitleGenres({ corrections }, { titleId }),
      await setTitleGenre(
        { corrections },
        { titleId, genreId, present: false },
      ),
    ]) {
      expect(result).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    }
  });
});
