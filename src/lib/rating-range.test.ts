import { describe, expect, it } from "vitest";
import { ratingRangeShort } from "./rating-range";

describe("ratingRangeShort", () => {
  it("descreve a faixa com vírgula decimal", () => {
    expect(ratingRangeShort("3", undefined)).toBe("3+");
    expect(ratingRangeShort("3", "4.5")).toBe("3–4,5");
    expect(ratingRangeShort(undefined, "2.5")).toBe("0–2,5");
    expect(ratingRangeShort("4", "4")).toBe("4");
  });
});
