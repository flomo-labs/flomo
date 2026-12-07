import { describe, expect, it } from "vitest";
import { listRowVariants } from "./list-row";

describe("listRowVariants (#545)", () => {
  it("alvo de toque de 44px e sem fundo próprio", () => {
    const c = listRowVariants();
    expect(c).toContain("min-h-touch");
    expect(c).not.toMatch(/\bbg-(surface|card)\b/);
    expect(c).not.toMatch(/\bborder\b/);
  });

  it("interativa liga hover e foco visível", () => {
    const c = listRowVariants({ interactive: true });
    expect(c).toContain("hover:bg-muted/50");
    expect(c).toContain("focus-visible:ring-3");
  });

  it("destrutiva usa o token de perigo", () => {
    expect(listRowVariants({ destructive: true })).toContain(
      "text-destructive",
    );
  });
});
