import { describe, expect, it } from "vitest";
import { profileMedals } from "./medals";

describe("profileMedals", () => {
  it("conta criada até 10/01/2027 em Brasília ganha a medalha de 2026", () => {
    expect(profileMedals(new Date("2027-01-11T02:59:59Z"))).toEqual([
      { kind: "edition", year: 2026 },
    ]);
  });

  it("a partir de 11/01/2027 não há medalha", () => {
    expect(profileMedals(new Date("2027-01-11T03:00:00Z"))).toEqual([]);
  });
});
