import { describe, expect, it } from "vitest";
import { AUTOR, avisosDeTexto, verificarRegras } from "./regras-de-pr.mjs";

const commit = (extra = {}) => ({
  sha: "abcdef1234",
  autor: AUTOR,
  committer: AUTOR,
  assunto: "feat(perfil): mostra o nome",
  corpo: "",
  ...extra,
});
const ok = { titulo: "feat(perfil): mostra o nome (#12)", corpo: "Closes #12", ramo: "feat/perfil-nome", commits: [commit()] };
const erros = (extra) => verificarRegras({ ...ok, ...extra });

describe("regras de PR", () => {
  it("aceita um PR em dia", () => expect(erros({})).toEqual([]));
  it("ignora o Dependabot", () =>
    expect(erros({ ator: "dependabot[bot]", titulo: "Bump x", ramo: "dependabot/npm/x" })).toEqual([]));
  it("exige o número da issue no título", () =>
    expect(erros({ titulo: "feat: algo" })).toHaveLength(1));
  it("barra branch com prefixo de ferramenta", () =>
    expect(erros({ ramo: "claude/project-thread-1" })).toHaveLength(1));
  it("aceita epic e preview", () => {
    expect(erros({ ramo: "epic/emails" })).toEqual([]);
    expect(erros({ ramo: "preview/teste" })).toEqual([]);
  });
  it("barra menção com arroba, mas não código nem e-mail", () => {
    expect(erros({ corpo: "fale com @fulano" })).toHaveLength(1);
    expect(erros({ corpo: "usa `@types/node` e contato@flomo.com.br" })).toEqual([]);
  });
  it("barra menção em commit", () =>
    expect(erros({ commits: [commit({ corpo: "cc @fulano" })] })).toHaveLength(1));
  it("exige Conventional Commits e barra wip", () => {
    expect(erros({ commits: [commit({ assunto: "ajustes" })] })).toHaveLength(1);
    expect(erros({ commits: [commit({ assunto: "wip: algo" })] })).toHaveLength(2);
  });
  it("exige o autor do repositório", () =>
    expect(erros({ commits: [commit({ autor: "Claude" })] })).toHaveLength(1));
  it("barra trailers de coautoria e de sessão", () => {
    expect(erros({ commits: [commit({ corpo: "Co-Authored-By: X <x@y.z>" })] })).toHaveLength(1);
    expect(erros({ commits: [commit({ corpo: "Claude-Session: https://x" })] })).toHaveLength(1);
  });
  it("barra texto que se dirige ao dono, mas não o bloco de atribuição", () => {
    expect(erros({ corpo: "Ajuste feito (para o Renato aceitar ou não)" })).toHaveLength(1);
    expect(erros({ corpo: "diga se quer o botão" })).toHaveLength(1);
    expect(erros({ corpo: "_Requested by **Renato** · [thread](https://x)_\nTexto impessoal." })).toEqual([]);
  });
  it("avisa de ponto e vírgula só fora de código", () => {
    expect(avisosDeTexto({ titulo: "x", corpo: "a; b" })).toHaveLength(1);
    expect(avisosDeTexto({ titulo: "x", corpo: "use `a; b`" })).toEqual([]);
  });
});
