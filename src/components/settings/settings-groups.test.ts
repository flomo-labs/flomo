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

  it("só mostra a extensão com a funcionalidade liberada", () => {
    const hrefs = (features: string[]) =>
      visibleSettingsGroups(features).map((g) => g.href);
    expect(hrefs([])).not.toContain("/configuracoes/extensao");
    expect(hrefs(["extensao"])).toContain("/configuracoes/extensao");
  });

  it("lista Notificações para todos, depois de Privacidade", () => {
    const hrefs = visibleSettingsGroups([]).map((g) => g.href);
    expect(hrefs.indexOf("/configuracoes/notificacoes")).toBe(
      hrefs.indexOf("/configuracoes/privacidade") + 1,
    );
  });
});
