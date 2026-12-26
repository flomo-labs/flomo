import { describe, expect, it } from "vitest";
import { profileMedals } from "./medals";

const EDITION = { kind: "edition", year: 2026 };
const DURING = new Date("2027-01-11T02:59:59Z");
const AFTER = new Date("2027-01-11T03:00:00Z");

describe("profileMedals", () => {
  it("conta criada até 10/01/2027 em Brasília ganha a medalha de 2026", () => {
    expect(profileMedals({ joinedAt: DURING, teams: [] }, AFTER)).toEqual([
      EDITION,
    ]);
    expect(profileMedals({ joinedAt: AFTER, teams: [] }, AFTER)).toEqual([]);
  });

  it("o time só aparece depois da temporada do ano", () => {
    const source = {
      joinedAt: new Date("2026-05-01T12:00:00Z"),
      teams: [
        { year: 2026, team: "bis" },
        { year: 2027, team: "cinema" },
      ],
    };
    expect(profileMedals(source, DURING)).toEqual([EDITION]);
    expect(profileMedals(source, AFTER)).toEqual([
      EDITION,
      { kind: "team", year: 2026, team: "bis" },
    ]);
  });

  it("ignora um time que o app não conhece", () => {
    const source = { joinedAt: AFTER, teams: [{ year: 2026, team: "outro" }] };
    expect(profileMedals(source, AFTER)).toEqual([]);
  });
});
