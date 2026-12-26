import { describe, expect, it } from "vitest";
import { monthName, weekdayName } from "./format";

describe("formatação de datas do Rewatch", () => {
  it("nomeia os sete dias da semana, de domingo a sábado", () => {
    expect([0, 1, 2, 3, 4, 5, 6].map(weekdayName)).toEqual([
      "domingo",
      "segunda-feira",
      "terça-feira",
      "quarta-feira",
      "quinta-feira",
      "sexta-feira",
      "sábado",
    ]);
  });

  it("nomeia os doze meses", () => {
    const months = Array.from({ length: 12 }, (_, i) => monthName(i + 1));
    expect(months[0]).toBe("janeiro");
    expect(months[11]).toBe("dezembro");
  });
});
