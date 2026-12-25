import { describe, expect, it } from "vitest";
import { addDays, monthBounds, weekOf } from "./calendar-days";

describe("calendar-days", () => {
  it("soma dias atravessando mês e ano", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
  });

  it("monta a semana de domingo a sábado", () => {
    // 2027-01-01 é uma sexta.
    const week = weekOf("2027-01-01");
    expect(week).toHaveLength(7);
    expect(week[0]).toBe("2026-12-27");
    expect(week[6]).toBe("2027-01-02");
    expect(weekOf("2026-12-27")).toEqual(week);
  });

  it("dá o primeiro e o último dia do mês", () => {
    expect(monthBounds("2028-02")).toEqual({
      from: "2028-02-01",
      to: "2028-02-29",
    });
    expect(monthBounds("2026-12").to).toBe("2026-12-31");
  });
});
