import { describe, expect, it } from "vitest";
import {
  canAccessSection,
  sectionsForRoles,
  sectionsForStaff,
} from "./sections";

describe("seções de administração", () => {
  it("sem cargo não há seção; admin vê o acesso antecipado", () => {
    expect(sectionsForRoles([])).toEqual([]);
    expect(canAccessSection([], "acesso-antecipado")).toBe(false);
    expect(canAccessSection(["admin"], "acesso-antecipado")).toBe(true);
  });

  it("moderador sozinho não vê o acesso antecipado, só as de moderação", () => {
    expect(sectionsForRoles(["moderator"]).map((s) => s.key)).toEqual([
      "denuncias",
      "contas",
      "ideias",
    ]);
    expect(canAccessSection(["moderator"], "acesso-antecipado")).toBe(false);
    expect(canAccessSection(["moderator"], "denuncias")).toBe(true);
    expect(canAccessSection(["moderator"], "moderadores")).toBe(false);
    expect(canAccessSection(["admin"], "moderadores")).toBe(true);
    expect(canAccessSection([], "denuncias")).toBe(false);
  });

  it("moderador só vê a seção das permissões que tem; admin vê todas", () => {
    expect(sectionsForStaff(["moderator"], [])).toEqual([]);
    expect(sectionsForStaff(["moderator"], ["curation"])).toEqual([]);
    expect(
      sectionsForStaff(["moderator"], ["reports"]).map((s) => s.key),
    ).toEqual(["denuncias"]);
    expect(
      sectionsForStaff(["admin", "moderator"], []).map((s) => s.key),
    ).toEqual([
      "acesso-antecipado",
      "feedback",
      "denuncias",
      "contas",
      "ideias",
      "moderadores",
    ]);
    expect(
      sectionsForStaff(["moderator"], ["sanctions"]).map((s) => s.key),
    ).toEqual(["contas"]);
    expect(sectionsForStaff([], ["reports"])).toEqual([]);
  });
});
