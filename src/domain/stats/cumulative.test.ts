import { describe, expect, it } from "vitest";
import { cumulativeTotals } from "./cumulative";

describe("cumulativeTotals", () => {
  it("soma as origens e acumula na ordem", () => {
    expect(
      cumulativeTotals([
        { app: 2, imported: 1 },
        { app: 0, imported: 0 },
        { app: 4, imported: 0 },
      ]),
    ).toEqual([3, 3, 7]);
  });

  it("sem baldes devolve vazio", () => {
    expect(cumulativeTotals([])).toEqual([]);
  });
});
