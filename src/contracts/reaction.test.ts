import { describe, expect, it } from "vitest";
import { REACTIONS, reactionSchema } from "./reaction";

describe("REACTIONS", () => {
  it("tem as 12 reações na ordem de exibição, sem repetir", () => {
    expect([...REACTIONS]).toEqual([
      "amei",
      "gostei",
      "entretido",
      "empolgado",
      "emocionado",
      "chocado",
      "assustado",
      "tenso",
      "confuso",
      "triste",
      "com_raiva",
      "entediado",
    ]);
    expect(new Set(REACTIONS).size).toBe(12);
  });

  it("aceita amei e gostei e recusa ids fora da lista", () => {
    expect(reactionSchema.safeParse("amei").success).toBe(true);
    expect(reactionSchema.safeParse("gostei").success).toBe(true);
    expect(reactionSchema.safeParse("adorei").success).toBe(false);
  });
});
