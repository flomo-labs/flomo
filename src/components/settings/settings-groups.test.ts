import { describe, expect, it } from "vitest";
import { visibleSettingsGroups } from "./settings-groups";

describe("visibleSettingsGroups", () => {
  it("esconde Importar de quem não tem a funcionalidade", () => {
    const hrefs = visibleSettingsGroups([]).map((g) => g.href);
    expect(hrefs).not.toContain("/configuracoes/importar");
    expect(hrefs[0]).toBe("/configuracoes/perfil");
  });

  it("mostra Importar com a funcionalidade liberada", () => {
    const hrefs = visibleSettingsGroups(["importacao"]).map((g) => g.href);
    expect(hrefs).toContain("/configuracoes/importar");
  });
});
