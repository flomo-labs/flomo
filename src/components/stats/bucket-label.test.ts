import { describe, expect, it } from "vitest";
import { bucketFullLabel, windowLabel } from "./bucket-label";

describe("rótulos das Estatísticas", () => {
  it("nomeia balde e janela", () => {
    expect(bucketFullLabel("2026-12-13", "day")).toBe("13 de dezembro de 2026");
    expect(windowLabel("month", "2026-12-01", "2026-12-31")).toBe(
      "dezembro de 2026",
    );
    expect(windowLabel("year", "2026-01-01", "2026-12-31")).toBe("2026");
  });

  it("semana no mesmo mês ou entre meses", () => {
    expect(windowLabel("week", "2026-12-13", "2026-12-19")).toBe(
      "13 a 19 de dez. de 2026",
    );
    expect(windowLabel("week", "2026-11-29", "2026-12-05")).toBe(
      "29 de nov. a 5 de dez. de 2026",
    );
  });
});
