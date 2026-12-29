import { describe, expect, it } from "vitest";
import { redactPath, redactUrl } from "./analytics-url";

describe("redactPath", () => {
  it("troca o nome de usuário do perfil", () => {
    expect(redactPath("/@fulano.teste")).toBe("/@[perfil]");
    expect(redactPath("/@fulano/biblioteca")).toBe("/@[perfil]/biblioteca");
    expect(redactPath("/perfil/fulano/seguindo")).toBe(
      "/perfil/[perfil]/seguindo",
    );
  });

  it("mantém os demais caminhos", () => {
    expect(redactPath("/titulo/ref/serie/1")).toBe("/titulo/ref/serie/1");
    expect(redactPath("/configuracoes/perfil")).toBe("/configuracoes/perfil");
  });
});

describe("redactUrl", () => {
  it("tira a consulta e o fragmento", () => {
    expect(redactUrl("https://exemplo.test/buscar?q=segredo#topo")).toBe(
      "https://exemplo.test/buscar",
    );
    expect(
      redactUrl("https://exemplo.test/emails/descadastrar?token=abc"),
    ).toBe("https://exemplo.test/emails/descadastrar");
  });

  it("mantém só os parâmetros de campanha", () => {
    expect(redactUrl("https://exemplo.test/@fulano?utm_source=story&q=x")).toBe(
      "https://exemplo.test/@[perfil]?utm_source=story",
    );
  });
});
