import { describe, expect, it } from "vitest";
import {
  checkTagMatchesVersion,
  needsChangelogWarning,
  releaseNotes,
} from "./changelog.mjs";

const changelog = `# Changelog

## [Não lançado]

## [1.0.0] - 2026-12-10

### Adicionado

- Lançamento público (#1).

## [0.12.4] - 2026-11-13

### Segurança

- Senha nova (#341).

[Não lançado]: https://example.test/compare/1.0.0...HEAD
[1.0.0]: https://example.test/compare/0.12.4...1.0.0
`;

describe("releaseNotes", () => {
  it("devolve só o trecho da versão", () => {
    expect(releaseNotes(changelog, "1.0.0")).toBe(
      "### Adicionado\n\n- Lançamento público (#1).",
    );
  });

  it("para no bloco de links do rodapé", () => {
    expect(releaseNotes(changelog, "0.12.4")).toBe(
      "### Segurança\n\n- Senha nova (#341).",
    );
  });

  it("falha quando a seção não existe ou está vazia", () => {
    expect(() => releaseNotes(changelog, "2.0.0")).toThrow(/não tem a seção/);
    expect(() =>
      releaseNotes("## [1.0.0] - x\n\n## [0.9.0] - y\n- a", "1.0.0"),
    ).toThrow(/vazia/);
  });
});

describe("checkTagMatchesVersion", () => {
  it("passa quando bate", () => {
    expect(() => checkTagMatchesVersion("1.0.0", "1.0.0")).not.toThrow();
  });

  it("falha quando diverge ou tem prefixo v", () => {
    expect(() => checkTagMatchesVersion("1.0.1", "1.0.0")).toThrow(/não bate/);
    expect(() => checkTagMatchesVersion("v1.0.0", "1.0.0")).toThrow(/formato/);
  });
});

describe("needsChangelogWarning", () => {
  const base = { title: "feat: algo (#9)", headRef: "feat/algo" };

  it("avisa quando altera src/ sem o changelog", () => {
    expect(
      needsChangelogWarning({ ...base, files: ["src/app/page.tsx"] }),
    ).toBe(true);
  });

  it("não avisa com changelog, docs, testes ou CI", () => {
    expect(
      needsChangelogWarning({ ...base, files: ["src/a.ts", "CHANGELOG.md"] }),
    ).toBe(false);
    expect(
      needsChangelogWarning({
        ...base,
        files: ["docs/x.md", "src/a.test.ts", ".github/workflows/ci.yml"],
      }),
    ).toBe(false);
  });

  it("não avisa no PR de release", () => {
    expect(
      needsChangelogWarning({
        files: ["src/a.ts"],
        title: "chore: release 1.0.0",
        headRef: "chore/release-1-0-0",
      }),
    ).toBe(false);
  });
});
