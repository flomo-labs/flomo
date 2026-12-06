import { describe, expect, it } from "vitest";
import {
  parseThemePreference,
  resolveIsDark,
  THEME_INIT_SCRIPT,
  THEME_STORAGE_KEY,
} from "./theme";

describe("parseThemePreference", () => {
  it("aceita os três valores", () => {
    expect(parseThemePreference("light")).toBe("light");
    expect(parseThemePreference("dark")).toBe("dark");
    expect(parseThemePreference("auto")).toBe("auto");
  });

  it("cai no Automático com valor ausente ou inválido", () => {
    expect(parseThemePreference(null)).toBe("auto");
    expect(parseThemePreference("system")).toBe("auto");
    expect(parseThemePreference(1)).toBe("auto");
  });
});

describe("resolveIsDark", () => {
  it("no Automático segue o sistema", () => {
    expect(resolveIsDark("auto", true)).toBe(true);
    expect(resolveIsDark("auto", false)).toBe(false);
  });

  it("a escolha manual vale mais que o sistema", () => {
    expect(resolveIsDark("dark", false)).toBe(true);
    expect(resolveIsDark("light", true)).toBe(false);
  });
});

describe("THEME_INIT_SCRIPT", () => {
  function run(stored: string | null, systemDark: boolean) {
    const classes = new Set<string>();
    const fake = {
      localStorage: { getItem: () => stored },
      matchMedia: () => ({ matches: systemDark }),
      document: {
        documentElement: {
          classList: {
            toggle: (name: string, on: boolean) =>
              on ? classes.add(name) : classes.delete(name),
          },
        },
      },
    };
    new Function("localStorage", "window", "document", THEME_INIT_SCRIPT)(
      fake.localStorage,
      fake,
      fake.document,
    );
    return classes.has("dark");
  }

  it("usa a mesma chave de armazenamento do app", () => {
    expect(THEME_INIT_SCRIPT).toContain(`"${THEME_STORAGE_KEY}"`);
  });

  it("concorda com resolveIsDark em todas as combinações", () => {
    for (const stored of ["light", "dark", "auto", null, "lixo"]) {
      for (const systemDark of [true, false]) {
        expect(run(stored, systemDark)).toBe(
          resolveIsDark(parseThemePreference(stored), systemDark),
        );
      }
    }
  });
});
