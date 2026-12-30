import { describe, expect, it } from "vitest";
import { undoExpired, undoUntil } from "./undo";

describe("prazo do desfazer da importação", () => {
  const createdAt = new Date("2026-01-01T12:00:00Z");
  // O 90º dia é 1º de abril, até 23:59:59 em Brasília.
  const last = new Date("2026-04-02T02:59:59.999Z");
  const after = new Date("2026-04-02T03:00:00Z");

  it("vale por 90 dias, até o fim do último dia em Brasília", () => {
    expect(undoUntil(createdAt)).toEqual(last);
    expect(undoExpired(createdAt, last)).toBe(false);
    expect(undoExpired(createdAt, after)).toBe(true);
  });
});
