import { describe, expect, it } from "vitest";
import { effectiveSharing, isAdult } from "./activity-sharing";

const TODAY = "2026-12-09";

describe("isAdult", () => {
  it("é maior de idade no dia em que faz 18 anos", () => {
    expect(isAdult("2008-12-09", TODAY)).toBe(true);
    expect(isAdult("2008-12-10", TODAY)).toBe(false);
  });
  it("sem data conta como menor", () => {
    expect(isAdult(null, TODAY)).toBe(false);
  });
});

describe("effectiveSharing", () => {
  const nulls = { watched: null, ratings: null, likes: null, comments: null };
  it("padrão ligado para maiores e desligado para menores ou sem data", () => {
    const on = { watched: true, ratings: true, likes: true, comments: true };
    const off = {
      watched: false,
      ratings: false,
      likes: false,
      comments: false,
    };
    expect(
      effectiveSharing({ ...nulls, birthDate: "1990-01-01" }, TODAY),
    ).toEqual(on);
    expect(
      effectiveSharing({ ...nulls, birthDate: "2015-01-01" }, TODAY),
    ).toEqual(off);
    expect(effectiveSharing({ ...nulls, birthDate: null }, TODAY)).toEqual(off);
    expect(effectiveSharing(null, TODAY)).toEqual(off);
  });
  it("o interruptor gravado vale mais que o padrão", () => {
    const r = effectiveSharing(
      { ...nulls, birthDate: "1990-01-01", likes: false },
      TODAY,
    );
    expect(r).toEqual({
      watched: true,
      ratings: true,
      likes: false,
      comments: true,
    });
    expect(
      effectiveSharing(
        { ...nulls, birthDate: "2015-01-01", watched: true },
        TODAY,
      ).watched,
    ).toBe(true);
  });
});
