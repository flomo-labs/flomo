import { describe, expect, it } from "vitest";
import { cardVariants } from "./card";

describe("cardVariants (#539)", () => {
  it("padrão: superfície preenchida, sem borda, padding p-3", () => {
    const c = cardVariants();
    expect(c).toContain("rounded-card");
    expect(c).toContain("bg-surface");
    expect(c).toContain("shadow-card");
    expect(c).toContain("p-3");
    expect(c).not.toMatch(/\bborder\b/);
  });

  it("tracejado é o único com borda", () => {
    expect(cardVariants({ variant: "dashed" })).toContain("border-dashed");
    for (const v of [
      "default",
      "raised",
      "highlight",
      "selected",
      "destructive",
    ] as const) {
      expect(cardVariants({ variant: v })).not.toMatch(/\bborder\b/);
    }
  });

  it("interativo adiciona hover e foco visível", () => {
    const c = cardVariants({ interactive: true });
    expect(c).toContain("hover:bg-muted/50");
    expect(c).toContain("focus-visible:ring-3");
  });
});
