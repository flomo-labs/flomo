import { describe, expect, it } from "vitest";
import {
  NAV_GLASS_INIT_SCRIPT,
  NAV_GLASS_STORAGE_KEY,
  parseNavGlass,
} from "./nav-glass";

describe("nav-glass", () => {
  it("só liga com o valor 'on'", () => {
    expect(parseNavGlass("on")).toBe(true);
    for (const v of ["off", "", null, undefined, "lixo"]) {
      expect(parseNavGlass(v)).toBe(false);
    }
  });

  it("o script usa a mesma chave e marca o html só quando ligado", () => {
    expect(NAV_GLASS_INIT_SCRIPT).toContain(`"${NAV_GLASS_STORAGE_KEY}"`);
    for (const stored of ["on", "off", null]) {
      const attrs = new Set<string>();
      const fake = {
        localStorage: { getItem: () => stored },
        document: {
          documentElement: { setAttribute: (n: string) => attrs.add(n) },
        },
      };
      new Function("localStorage", "document", NAV_GLASS_INIT_SCRIPT)(
        fake.localStorage,
        fake.document,
      );
      expect(attrs.has("data-nav-glass")).toBe(stored === "on");
    }
  });
});
