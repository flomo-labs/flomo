import { describe, expect, it } from "vitest";
import { fieldAsPill, pillClip, unionBox } from "./search-morph";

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

describe("superfície da saída", () => {
  const field = { left: 12, top: 12, width: 310, height: 44 };
  const pill = { left: 250, top: 8, width: 128, height: 50 };
  const area = unionBox(field, pill);

  it("cobre o campo e a pílula", () => {
    expect(area).toEqual({ left: 12, top: 8, width: 366, height: 50 });
  });

  it("recorta do campo até a pílula, com a borda de 1px no fim", () => {
    expect(pillClip(area, field)).toBe("inset(4px 56px 2px 0px round 999px)");
    expect(pillClip(area, pill)).toBe("inset(0px 0px 0px 238px round 999px)");
    expect(pillClip(area, pill, 1)).toBe(
      "inset(1px 1px 1px 239px round 999px)",
    );
  });
});
