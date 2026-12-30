import { describe, expect, it } from "vitest";
import { fieldAsPill } from "./search-morph";

describe("fieldAsPill", () => {
  const field = { left: 12, top: 12, width: 310, height: 44 };

  it("leva o campo para a posição e a largura da pílula", () => {
    const pill = { left: 250, top: 8, width: 128, height: 50 };
    expect(fieldAsPill(pill, field)).toEqual({
      transform: "translate(238px, -1px)",
      clipPath: "inset(0px 182px 0px 0px round 999px)",
    });
  });

  it("não recorta quando a pílula é mais larga que o campo", () => {
    const pill = { left: 12, top: 8, width: 320, height: 50 };
    expect(fieldAsPill(pill, field).clipPath).toBe(
      "inset(0px 0px 0px 0px round 999px)",
    );
  });
});
