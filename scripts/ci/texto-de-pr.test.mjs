import { describe, expect, it } from "vitest";
import { verificarTexto } from "./texto-de-pr.mjs";

const ok = { titulo: "feat(perfil): mostra o nome (#12)", corpo: "Closes #12" };

describe("texto do PR", () => {
  it("aceita texto em dia", () => expect(verificarTexto(ok)).toEqual([]));
  it("barra menção com arroba, mas não código nem e-mail", () => {
    expect(verificarTexto({ ...ok, corpo: "fale com @fulano" })).toHaveLength(1);
    expect(verificarTexto({ ...ok, corpo: "usa `@types/node` e contato@flomo.com.br" })).toEqual([]);
  });
  it("barra texto que se dirige ao dono, mas não o bloco de atribuição", () => {
    expect(verificarTexto({ ...ok, corpo: "Ajuste feito (para o Renato aceitar ou não)" })).toHaveLength(1);
    expect(verificarTexto({ ...ok, corpo: "diga se quer o botão" })).toHaveLength(1);
    expect(verificarTexto({ ...ok, corpo: "_Requested by **Renato** · [thread](https://x)_\nTexto impessoal." })).toEqual([]);
  });
  it("barra ponto e vírgula fora de código", () => {
    expect(verificarTexto({ ...ok, corpo: "a; b" })).toHaveLength(1);
    expect(verificarTexto({ ...ok, corpo: "use `a; b`" })).toEqual([]);
  });
});
