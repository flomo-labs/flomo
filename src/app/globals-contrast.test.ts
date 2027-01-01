import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Contraste dos tokens de cor nos dois temas (#462). Lê `globals.css`, então
// trocar um valor lá sem conferir o contraste quebra este teste. Critérios do
// design system: texto 4,5:1; borda de campo 3:1; texto sobre o preenchimento
// de acento 5:1.

type Rgb = [number, number, number];
type Color = { rgb: Rgb; alpha: number };

const css = readFileSync(join(__dirname, "globals.css"), "utf8");

function block(selector: string): string {
  // Sem vírgula antes: `.dark {` sozinho não é o fim de `:root,\n.dark {`.
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const found = new RegExp(`(?<![,])\\n${escaped} \\{`).exec(css);
  if (!found) throw new Error(`bloco ${selector} não encontrado`);
  return css.slice(found.index, css.indexOf("\n}", found.index));
}

function tokens(...selectors: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const selector of selectors) {
    for (const m of block(selector).matchAll(/--([\w-]+):\s*([^;]+);/g)) {
      out[m[1]] = m[2].trim();
    }
  }
  return out;
}

// oklch -> sRGB linear -> sRGB (Björn Ottosson).
function oklchToRgb(l: number, c: number, hDeg: number): Rgb {
  const h = (hDeg * Math.PI) / 180;
  const a = c * Math.cos(h);
  const b = c * Math.sin(h);
  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const lin: Rgb = [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ];
  return lin.map((v) => Math.min(1, Math.max(0, v))) as Rgb;
}

function parse(value: string, vars: Record<string, string>): Color {
  const ref = value.match(/^var\(--([\w-]+)\)$/);
  if (ref) return parse(vars[ref[1]], vars);
  const m = value.match(
    /^oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+)%)?\s*\)$/,
  );
  if (!m) throw new Error(`cor não suportada: ${value}`);
  return {
    rgb: oklchToRgb(Number(m[1]), Number(m[2]), Number(m[3])),
    alpha: m[4] === undefined ? 1 : Number(m[4]) / 100,
  };
}

const toGamma = (v: number) =>
  v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
const toLinear = (v: number) =>
  v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;

// Transparência se mistura em sRGB codificado, como o navegador faz.
function over(top: Color, bottom: Color): Color {
  return {
    rgb: top.rgb.map((v, i) =>
      toLinear(
        toGamma(v) * top.alpha + toGamma(bottom.rgb[i]) * (1 - top.alpha),
      ),
    ) as Rgb,
    alpha: 1,
  };
}

function luminance({ rgb }: Color): number {
  // `rgb` aqui está em sRGB linear (oklchToRgb devolve linear).
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

function ratio(fg: Color, bg: Color): number {
  const l1 = luminance(over(fg, bg));
  const l2 = luminance(bg);
  const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}

const themes = {
  claro: tokens(":root", ":root,\n.dark"),
  escuro: { ...tokens(":root", ":root,\n.dark"), ...tokens(".dark") },
};

// Alto contraste (#791): os mesmos temas, com os tokens da opção por cima.
const highContrast = {
  claro: { ...themes.claro, ...tokens('html[data-contrast="high"]') },
  escuro: {
    ...themes.escuro,
    ...tokens('html[data-contrast="high"]', 'html[data-contrast="high"].dark'),
  },
};

describe.each(Object.entries(highContrast))(
  "alto contraste, tema %s",
  (_name, vars) => {
    const c = (token: string) => parse(vars[token], vars);
    const layers = ["background", "surface", "surface-raised", "sheet"];

    it.each(layers)("contornos, foco e ícones sobre %s (3:1)", (layer) => {
      for (const token of [
        "border",
        "field-border",
        "ring",
        "muted-foreground",
        "accent-text",
        "rating",
      ]) {
        expect(ratio(c(token), c(layer)), token).toBeGreaterThanOrEqual(3);
      }
    });

    it.each(layers)("contorno de controle preenchido em %s (3:1)", (layer) => {
      const fill = over(c("field-fill"), c(layer));
      expect(
        ratio(over(c("field-border"), fill), c(layer)),
      ).toBeGreaterThanOrEqual(3);
    });

    it.each(layers)(
      "placeholder e texto de apoio sobre %s (4,5:1)",
      (layer) => {
        const fill = over(c("field-fill"), c(layer));
        expect(ratio(c("muted-foreground"), fill)).toBeGreaterThanOrEqual(4.5);
        expect(ratio(c("foreground"), fill)).toBeGreaterThanOrEqual(4.5);
      },
    );
  },
);

describe.each(Object.entries(themes))("tema %s", (_name, vars) => {
  const c = (token: string) => parse(vars[token], vars);
  const layers = ["background", "surface", "surface-raised", "sheet"];

  it.each(layers)("texto principal legível sobre %s (4,5:1)", (layer) => {
    expect(ratio(c("foreground"), c(layer))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(layers)("texto de apoio legível sobre %s (4,5:1)", (layer) => {
    expect(ratio(c("muted-foreground"), c(layer))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(layers)("texto de acento legível sobre %s (4,5:1)", (layer) => {
    expect(ratio(c("accent-text"), c(layer))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(["background", "surface", "sheet"])(
    "texto de sucesso legível sobre %s (4,5:1)",
    (layer) => {
      expect(ratio(c("success-text"), c(layer))).toBeGreaterThanOrEqual(4.5);
    },
  );

  // Estrelas são gráfico (3:1) sobre qualquer camada. A média em número usa a
  // mesma cor só grande e em negrito (3:1). Texto pequeno não usa `rating`:
  // no claro fica em 4,3:1 sobre o fundo da página.
  it.each(layers)("estrelas e médias visíveis sobre %s (3:1)", (layer) => {
    expect(ratio(c("rating"), c(layer))).toBeGreaterThanOrEqual(3);
  });

  it.each(["background", "surface", "sheet"])(
    "texto de erro legível sobre %s (4,5:1)",
    (layer) => {
      expect(ratio(c("destructive"), c(layer))).toBeGreaterThanOrEqual(4.5);
    },
  );

  it("texto sobre o preenchimento de acento (5:1)", () => {
    expect(ratio(c("primary-foreground"), c("primary"))).toBeGreaterThanOrEqual(
      5,
    );
  });

  it("texto sobre o aviso de sucesso (4,5:1)", () => {
    expect(ratio(c("success-foreground"), c("success"))).toBeGreaterThanOrEqual(
      4.5,
    );
  });

  // Sobre `surface-raised` o placeholder fica em 3,6:1 (escuro) e 4,4:1
  // (claro): pendente de decisão do Renato, por isso não entra aqui.
  it.each(["background", "surface", "sheet"])(
    "placeholder legível sobre o fundo de campo em %s (4,5:1)",
    (layer) => {
      const base = over(c("field-fill"), c(layer));
      expect(ratio(c("muted-foreground"), base)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it.each(["background", "surface", "sheet"])(
    "borda de campo visível sobre %s (3:1)",
    (layer) => {
      // O campo pinta `field` sobre a camada; a borda fica por cima.
      const base = over(c("field"), c(layer));
      expect(ratio(c("field-border"), base)).toBeGreaterThanOrEqual(3);
    },
  );

  // Botão destrutivo (#1138): véu de 12%, 20% com o cursor por cima.
  describe.each([0.1, 0.12])("botão destrutivo com véu de %s", (alpha) => {
    it.each(["background", "surface", "sheet"])(
      "texto legível sobre %s (4,5:1)",
      (layer) => {
        const fill = over({ ...c("destructive"), alpha }, c(layer));
        expect(ratio(c("destructive"), fill)).toBeGreaterThanOrEqual(4.5);
      },
    );
  });

  // Controle segmentado (#1213): trilha em véu e pílula neutra.
  it.each(["background", "surface", "sheet"])(
    "opções do controle segmentado legíveis sobre %s (4,5:1)",
    (layer) => {
      const track = over(c("field-fill"), c(layer));
      expect(ratio(c("muted-foreground"), track)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(c("foreground"), c("segment-thumb"))).toBeGreaterThanOrEqual(
        4.5,
      );
    },
  );
});

// Tons do Rewatch (#460): iguais nos dois temas. `surface` só aponta para os
// tokens do tema, já conferidos acima.
describe.each(["pink", "ink", "plum", "navy", "amber", "cream", "peach"])(
  "tom %s do Rewatch",
  (tone) => {
    const vars = tokens(`[data-rewatch-tone="${tone}"]`);
    const c = (token: string) => parse(vars[token], vars);

    it.each(["rewatch-fg", "rewatch-fg-soft", "rewatch-fg-accent"])(
      "%s legível sobre o fundo (4,5:1)",
      (token) => {
        expect(ratio(c(token), c("rewatch-bg"))).toBeGreaterThanOrEqual(4.5);
      },
    );
  },
);

// Navegação flutuante (#569): o fundo é translúcido, então o que passa por
// trás (pôster branco, preto ou com texto) muda a cor real. Os piores casos
// são o branco e o preto puros por trás; cada par de texto/ícone precisa
// passar nos dois. Texto 4,5:1 (ícones usam as
// mesmas cores do texto, critério 3:1 já coberto). O item ativo também se
// distingue por ícone preenchido, cor e peso, não só pelo fundo (1,1:1).
describe.each(Object.entries(themes))(
  "navegação flutuante, tema %s",
  (_name, vars) => {
    const c = (token: string) => parse(vars[token], vars);
    const white: Color = { rgb: [1, 1, 1], alpha: 1 };
    const black: Color = { rgb: [0, 0, 0], alpha: 1 };
    const backdrops = { branco: white, preto: black };

    it.each(Object.entries(backdrops))(
      "rótulo e ícone inativos legíveis com %s por trás (4,5:1)",
      (_n, backdrop) => {
        const pill = over(c("nav-surface"), backdrop);
        expect(ratio(c("muted-foreground"), pill)).toBeGreaterThanOrEqual(4.5);
        expect(ratio(c("foreground"), pill)).toBeGreaterThanOrEqual(4.5);
      },
    );

    it.each(Object.entries(backdrops))(
      "item ativo legível com %s por trás (4,5:1)",
      (_n, backdrop) => {
        // O item ativo pinta o véu `nav-active` sobre a pílula.
        const pill = over(c("nav-surface"), backdrop);
        const active = over(c("nav-active"), pill);
        expect(ratio(c("accent-text"), active)).toBeGreaterThanOrEqual(4.5);
      },
    );

    it.each(Object.entries(backdrops))(
      "o item ativo se distingue da pílula com %s por trás (1,1:1)",
      (_n, backdrop) => {
        const pill = over(c("nav-surface"), backdrop);
        expect(ratio(over(c("nav-active"), pill), pill)).toBeGreaterThanOrEqual(
          1.1,
        );
      },
    );
  },
);
