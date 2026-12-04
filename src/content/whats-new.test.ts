import { describe, expect, it } from "vitest";
import { isAppVersion } from "@/contracts/app-version";
import {
  WHATS_NEW_KIND_LABEL,
  latestWhatsNew,
  whatsNew,
  whatsNewFor,
} from "./whats-new";

describe("whatsNew", () => {
  it("tem versões válidas e únicas", () => {
    const versions = whatsNew.map((entry) => entry.version);
    expect(versions.every(isAppVersion)).toBe(true);
    expect(new Set(versions).size).toBe(versions.length);
  });

  it("tem itens completos, com id único por entrada", () => {
    for (const entry of whatsNew) {
      expect(entry.items.length).toBeGreaterThan(0);
      const ids = entry.items.map((item) => item.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const item of entry.items) {
        expect(item.title.trim()).not.toBe("");
        expect(item.description.trim()).not.toBe("");
        expect(WHATS_NEW_KIND_LABEL[item.kind]).toBeDefined();
        expect(`${item.title} ${item.description}`).not.toMatch(
          /upnext|up next/i,
        );
      }
    }
  });
});

describe("whatsNewFor e latestWhatsNew", () => {
  const first = whatsNew[0].version;

  it("acha a entrada da versão exata e nenhuma para versão sem entrada", () => {
    expect(whatsNewFor(first)?.version).toBe(first);
    expect(whatsNewFor("0.0.1")).toBeUndefined();
  });

  it("devolve a mais recente que não passa da versão atual", () => {
    expect(latestWhatsNew("99.0.0")).toBeDefined();
    expect(latestWhatsNew("0.0.1")).toBeUndefined();
  });
});
