import { describe, expect, it } from "vitest";
import { profileMedals } from "./medals";

const EDITION = { kind: "edition", year: 2026 };
const DURING = new Date("2027-01-11T02:59:59Z");
const AFTER = new Date("2027-01-11T03:00:00Z");

describe("profileMedals", () => {
  it("conta criada até 31/12/2026 em Brasília ganha a medalha de 2026", () => {
    const medals = (joinedAt: string) =>
      profileMedals({ joinedAt: new Date(joinedAt), teams: [] }, AFTER);

    expect(medals("2027-01-01T02:59:59Z")).toEqual([EDITION]);
    expect(medals("2027-01-01T03:00:00Z")).toEqual([]);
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
