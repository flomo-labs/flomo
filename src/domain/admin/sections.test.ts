import { describe, expect, it } from "vitest";
import { canAccessSection, sectionsForRoles } from "./sections";

describe("seções de administração", () => {
  it("sem cargo não há seção; admin vê o acesso antecipado", () => {
    expect(sectionsForRoles([])).toEqual([]);
    expect(canAccessSection([], "acesso-antecipado")).toBe(false);
    expect(canAccessSection(["admin"], "acesso-antecipado")).toBe(true);
  });

  it("moderador sozinho não vê o acesso antecipado", () => {
    expect(sectionsForRoles(["moderator"])).toEqual([]);
    expect(canAccessSection(["moderator"], "acesso-antecipado")).toBe(false);
  });
});
