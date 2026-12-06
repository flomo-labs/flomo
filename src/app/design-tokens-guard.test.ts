import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// Guarda dos tokens de forma, tipografia, elevação e movimento (#463): telas
// e componentes usam os nomes do design system, nunca valores soltos. Falhou?
// Use o token; se o papel não existe, crie-o em `globals.css` e em
// `docs/design-system.md`. Exceção só com motivo, na lista abaixo.

const SRC = join(__dirname, "..");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return files(full);
    return /\.tsx$/.test(name) && !/\.test\./.test(name) ? [full] : [];
  });
}

// Arquivos com valores próprios: botão oficial do Google (ativo da marca) e a
// landing (tipografia de capa própria).
const EXEMPT = new Set([
  "components/google-button.tsx",
  "app/_landing/landing.tsx",
]);

// Altura de controle: `control-xs` 28, `control-sm` 32, `control` 36,
// `control-lg` 40 e `touch` 44 (no lugar de h-7..h-11 e size-8..size-11).

// Passos da escala de opacidade (docs/design-system.md).
const OPACITY_STEPS = new Set([5, 6, 10, 12, 20, 30, 50, 80, 85, 90]);

// `rounded-[...]` aceitos: herdar do pai e o raio concêntrico (raio externo
// menos o espaço entre os dois), que não cabe numa escala fixa.
const ROUNDED_OK =
  /^(inherit|2px|4px|calc\(var\(--radius-(card|field)\)-\d+px\))$/;

const sources = files(SRC)
  .map((full) => ({ rel: relative(SRC, full).replaceAll("\\", "/"), full }))
  .filter(({ rel }) => !EXEMPT.has(rel))
  .map(({ rel, full }) => ({ rel, text: readFileSync(full, "utf8") }));

function offenders(pattern: RegExp, ok?: (m: RegExpMatchArray) => boolean) {
  const out: string[] = [];
  for (const { rel, text } of sources) {
    for (const m of text.matchAll(pattern)) {
      if (!ok || !ok(m)) out.push(`${rel}: ${m[0]}`);
    }
  }
  return out;
}

describe("tokens de design (#463)", () => {
  it("opacidade só nos passos da escala", () => {
    const found = offenders(
      /\b(?:bg|text|border|ring|from|via|to|fill|stroke|outline|divide)-(?:[a-z]+(?:-[a-z]+)*)\/(\d+)\b/g,
      (m) => OPACITY_STEPS.has(Number(m[1])),
    );
    expect(found).toEqual([]);
  });

  it("sem text-[...] solto", () => {
    expect(offenders(/\btext-\[[^\]]+\]/g)).toEqual([]);
  });

  it("sem rounded-[...] solto", () => {
    expect(
      offenders(/\brounded(?:-[a-z]+)?-\[([^\]]+)\]/g, (m) =>
        ROUNDED_OK.test(m[1]),
      ),
    ).toEqual([]);
  });

  it("sem sombra nativa nem sombra solta (use shadow-elevation-*)", () => {
    expect(offenders(/\bshadow-(?:xs|sm|md|lg|xl|2xl|\[[^\]]+\])/g)).toEqual(
      [],
    );
  });

  it("sem z-index numérico (use z-sticky, z-nav, z-overlay, z-toast)", () => {
    // z-10/z-20 locais (`relative`, empilhar dentro do próprio bloco) ficam.
    expect(offenders(/(?<![-\w])z-(?:30|40|50|\[[^\]]+\])/g)).toEqual([]);
  });

  it("sem duração solta (use duration-fast, -base ou -slow)", () => {
    expect(offenders(/\bduration-(?:\d+|\[[^\]]+\])/g)).toEqual([]);
  });

  it("altura de controle só por token (h-control-*, h-touch)", () => {
    // Ícones e miniaturas de 32/40px (não são controles) ficam fora.
    const NOT_CONTROL = new Set([
      "components/star-rating.tsx",
      "app/redefinir-senha/page.tsx",
      "app/_auth/forgot-password-form.tsx",
      "app/_auth/email-auth-panel.tsx",
    ]);
    const found: string[] = [];
    for (const { rel, text } of sources) {
      if (NOT_CONTROL.has(rel)) continue;
      for (const m of text.matchAll(
        /(?<![-\w])(?:min-h|max-h|h|size)-(?:8|9|10|11)(?![\w.\/%-])/g,
      )) {
        found.push(`${rel}: ${m[0]}`);
      }
    }
    expect(found).toEqual([]);
  });

  describe("globals.css", () => {
    const css = readFileSync(join(__dirname, "globals.css"), "utf8");
    const dark = css.slice(css.indexOf("\n.dark {"));
    const light = css.slice(
      css.indexOf(":root {"),
      css.indexOf("\n:root,\n.dark"),
    );

    it.each([
      "--spacing-control-xs",
      "--spacing-control-sm",
      "--spacing-control",
      "--spacing-control-lg",
      "--spacing-touch",
      "--radius-field",
      "--radius-card",
      "--radius-poster",
      "--radius-sheet",
      "--duration-fast",
      "--duration-base",
      "--duration-slow",
      "--ease-standard",
      "--ease-spring",
    ])("token %s existe", (name) => {
      expect(css).toContain(`${name}:`);
    });

    it.each(["--elevation-card", "--elevation-1", "--elevation-2"])(
      "elevação %s existe nos dois temas",
      (name) => {
        expect(light).toContain(`${name}:`);
        expect(dark).toContain(`${name}:`);
      },
    );

    it("durações e raios com os valores decididos", () => {
      expect(css).toContain("--duration-fast: 120ms");
      expect(css).toContain("--duration-base: 200ms");
      expect(css).toContain("--duration-slow: 350ms");
      expect(css).toContain("--radius-card: 1.25rem");
      expect(css).toContain("--container-page: 75rem");
    });
  });
});
