import { describe, expect, it } from "vitest";
import { actionsFor, daysText, fill } from "./labels";

describe("fila de denúncias", () => {
  it("comentário existente aceita as quatro ações", () => {
    expect(actionsFor({ targetType: "comment", hasComment: true })).toEqual([
      "hide",
      "remove",
      "mark_spoiler",
      "dismiss",
    ]);
  });

  it("perfil e comentário apagado só aceitam dispensar", () => {
    expect(actionsFor({ targetType: "profile", hasComment: false })).toEqual([
      "dismiss",
    ]);
    expect(actionsFor({ targetType: "comment", hasComment: false })).toEqual([
      "dismiss",
    ]);
  });

  it("fill troca as chaves", () => {
    expect(fill("{a} e {b}", { a: "x" })).toBe("x e ");
  });
});

describe("daysText", () => {
  const labels = { daysOne: "{days} dia", daysOther: "{days} dias" };
  it("usa o singular só para 1 dia", () => {
    expect(daysText(labels, 1)).toBe("1 dia");
    expect(daysText(labels, 7)).toBe("7 dias");
    expect(daysText(labels, 30)).toBe("30 dias");
  });
});
