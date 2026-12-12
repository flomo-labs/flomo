import { describe, expect, it } from "vitest";
import { actionsFor, fill } from "./labels";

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
