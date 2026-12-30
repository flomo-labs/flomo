import { describe, expect, it } from "vitest";
import { submitFeedbackInputSchema } from "./feature-feedback";

const parse = (input: object) =>
  submitFeedbackInputSchema.safeParse({ featureKey: "importacao", ...input });

describe("submitFeedbackInputSchema", () => {
  it("o cartão exige a nota", () => {
    expect(parse({ kind: "card", comment: "faltou algo" }).success).toBe(false);
    expect(parse({ kind: "card", rating: 4 }).success).toBe(true);
  });

  it("o botão aceita só o texto, mas não um envio vazio", () => {
    expect(parse({ kind: "button", comment: "faltou algo" }).success).toBe(
      true,
    );
    expect(parse({ kind: "button", comment: "   " }).success).toBe(false);
  });

  it("recusa nota fora de 1 a 5 e texto acima de 1000", () => {
    expect(parse({ kind: "card", rating: 6 }).success).toBe(false);
    expect(parse({ kind: "button", comment: "a".repeat(1001) }).success).toBe(
      false,
    );
  });
});
