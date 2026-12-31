import { describe, expect, it } from "vitest";
import {
  CONTRAST_INIT_SCRIPT,
  CONTRAST_STORAGE_KEY,
  parseContrastChoice,
  resolveHighContrast,
  SYSTEM_MORE_CONTRAST,
} from "./contrast";

describe("resolveHighContrast", () => {
  it("sem escolha salva, segue o sistema", () => {
    expect(resolveHighContrast(null, true)).toBe(true);
    expect(resolveHighContrast(null, false)).toBe(false);
  });

  it("a escolha manual vale mais que o sistema", () => {
    expect(resolveHighContrast("on", false)).toBe(true);
    expect(resolveHighContrast("off", true)).toBe(false);
  });
});

describe("CONTRAST_INIT_SCRIPT", () => {
  function run(stored: string | null, systemMore: boolean) {
    const attributes = new Set<string>();
    const fake = {
      localStorage: { getItem: () => stored },
      matchMedia: () => ({ matches: systemMore }),
      document: {
        documentElement: {
          setAttribute: (name: string) => attributes.add(name),
        },
      },
    };
    new Function("localStorage", "window", "document", CONTRAST_INIT_SCRIPT)(
      fake.localStorage,
      fake,
      fake.document,
    );
    return attributes.has("data-contrast");
  }

  it("usa a mesma chave e a mesma consulta do app", () => {
    expect(CONTRAST_INIT_SCRIPT).toContain(`"${CONTRAST_STORAGE_KEY}"`);
    expect(CONTRAST_INIT_SCRIPT).toContain(`"${SYSTEM_MORE_CONTRAST}"`);
  });

  it("concorda com resolveHighContrast em todas as combinações", () => {
    for (const stored of ["on", "off", null, "lixo"]) {
      for (const systemMore of [true, false]) {
        expect(run(stored, systemMore)).toBe(
          resolveHighContrast(parseContrastChoice(stored), systemMore),
        );
      }
    }
  });
});
