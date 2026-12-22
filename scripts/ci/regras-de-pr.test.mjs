import { describe, expect, it } from "vitest";
import { AUTOR, verificarRegras } from "./regras-de-pr.mjs";

const commit = (extra = {}) => ({
  sha: "abcdef1234",
  autor: AUTOR,
  committer: AUTOR,
  assunto: "feat(perfil): mostra o nome",
  corpo: "",
  ...extra,
});
const ok = { ramo: "feat/perfil-nome", commits: [commit()] };
const erros = (extra) => verificarRegras({ ...ok, ...extra });

describe("regras de commits e de branch", () => {
  it("aceita um PR em dia", () => expect(erros({})).toEqual([]));
  it("ignora o Dependabot", () =>
    expect(erros({ ator: "dependabot[bot]", ramo: "dependabot/npm/x", commits: [commit({ assunto: "Bump x", autor: "dependabot[bot]" })] })).toEqual([]));
  it("barra branch com prefixo de ferramenta", () =>
    expect(erros({ ramo: "claude/project-thread-1" })).toHaveLength(1));
  it("aceita epic e preview", () => {
    expect(erros({ ramo: "epic/emails" })).toEqual([]);
    expect(erros({ ramo: "preview/teste" })).toEqual([]);
  });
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
});
