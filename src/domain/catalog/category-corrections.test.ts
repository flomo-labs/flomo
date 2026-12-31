import { describe, expect, it, vi } from "vitest";
import {
  getTitleCategory,
  setTitleCategory,
  type CategoryCorrectionRepository,
} from "./category-corrections";

const titleId = "3f1c2b8e-1d2a-4c5b-9e7f-0a1b2c3d4e5f";

function repo(over: Partial<CategoryCorrectionRepository> = {}) {
  return {
    isAdmin: vi.fn(async () => true),
    readTitleCategory: vi.fn(async () => ({
      mediaType: "movie" as const,
      automatic: "movie" as const,
      correction: null,
    })),
    saveCorrection: vi.fn(async () => {}),
    ...over,
  };
}

describe("correção de categoria", () => {
  it("só quem administra lê e grava", async () => {
    const categories = repo({ isAdmin: vi.fn(async () => false) });
    for (const result of [
      await getTitleCategory({ categories }, { titleId }),
      await setTitleCategory({ categories }, { titleId, category: "anime" }),
    ]) {
      expect(result).toMatchObject({ error: { code: "FORBIDDEN" } });
    }
    expect(categories.saveCorrection).not.toHaveBeenCalled();
  });

  it("oferece só as categorias do tipo e recusa as outras", async () => {
    const categories = repo();
    expect(await getTitleCategory({ categories }, { titleId })).toMatchObject({
      value: { options: ["movie", "anime", "documentary"] },
    });
    expect(
      await setTitleCategory(
        { categories },
        { titleId, category: "soap_opera" },
      ),
    ).toMatchObject({ error: { code: "INVALID_INPUT" } });
    expect(categories.saveCorrection).not.toHaveBeenCalled();
  });

  it("grava a correção e apaga ao voltar ao cálculo", async () => {
    const categories = repo();
    await setTitleCategory({ categories }, { titleId, category: "anime" });
    await setTitleCategory({ categories }, { titleId, category: "movie" });
    expect(vi.mocked(categories.saveCorrection).mock.calls).toEqual([
      [titleId, "anime"],
      [titleId, null],
    ]);
  });
});
