import { describe, expect, it } from "vitest";
import { relativeTime } from "./relative-time";

const now = Date.parse("2026-12-12T12:00:00Z");

describe("relativeTime", () => {
  it("diz agora abaixo de um minuto", () => {
    expect(relativeTime("2026-12-12T11:59:40Z", now)).toBe("agora");
  });
  it("usa a maior unidade que cabe", () => {
    expect(relativeTime("2026-12-12T11:55:00Z", now)).toMatch(/5/);
    expect(relativeTime("2026-12-12T10:00:00Z", now)).toMatch(/2/);
    expect(relativeTime("2026-12-09T12:00:00Z", now)).toMatch(/3/);
  });
});
