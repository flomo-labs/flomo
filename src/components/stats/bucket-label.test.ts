import { describe, expect, it } from "vitest";
import { axisLabel, bucketFullLabel, windowLabel } from "./bucket-label";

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

  it("rótulo do eixo X por período", () => {
    expect(axisLabel("2026-12-13", "day", 0, 7)).toBe("dom.");
    expect(axisLabel("2026-12-06", "day", 5, 31)).toBe("6");
    expect(axisLabel("2026-12-07", "day", 6, 31)).toBeUndefined();
    expect(axisLabel("2026-03-01", "month", 2, 12)).toBe("M");
    // Tudo: poucos anos mostram todos, muitos mostram de dois em dois.
    expect(axisLabel("2024-01-01", "year", 0, 3)).toBe("2024");
    expect(axisLabel("2026-01-01", "year", 9, 10)).toBe("2026");
    expect(axisLabel("2025-01-01", "year", 8, 10)).toBeUndefined();
  });
});
