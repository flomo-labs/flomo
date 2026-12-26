import { describe, expect, it } from "vitest";
import { recapSeasonYear } from "./season";

describe("recapSeasonYear", () => {
  it("em janeiro ainda é o ano que terminou", () => {
    expect(recapSeasonYear("2026-12-10")).toBe(2026);
    expect(recapSeasonYear("2026-12-31")).toBe(2026);
    expect(recapSeasonYear("2027-01-01")).toBe(2026);
    expect(recapSeasonYear("2027-01-10")).toBe(2026);
  });

  it("fora da temporada não há Rewatch", () => {
    expect(recapSeasonYear("2027-01-11")).toBeNull();
    expect(recapSeasonYear("2026-12-09")).toBeNull();
  });
});
