import { describe, expect, it } from "vitest";
import {
  compareAppVersions,
  hasNewerVersion,
  isAppVersion,
} from "./app-version";

describe("isAppVersion", () => {
  it("aceita X.Y.Z, com sufixo opcional", () => {
    for (const v of ["0.12.4", "1.0.0", "1.0.0-rc.1", "10.20.30-beta.3"]) {
      expect(isAppVersion(v), v).toBe(true);
    }
  });

  it("recusa o que não é versão", () => {
    for (const v of ["", "1.2", "v1.2.3", "1.2.3.4", "a.b.c", "1.2.3-", 3]) {
      expect(isAppVersion(v), String(v)).toBe(false);
    }
  });
});

describe("compareAppVersions", () => {
  it("compara números, não texto", () => {
    expect(compareAppVersions("0.12.10", "0.12.9")).toBeGreaterThan(0);
    expect(compareAppVersions("0.2.0", "0.12.0")).toBeLessThan(0);
    expect(compareAppVersions("1.0.0", "0.99.99")).toBeGreaterThan(0);
    expect(compareAppVersions("0.12.4", "0.12.4")).toBe(0);
  });

  it("a final vale mais que a de pré-lançamento com os mesmos números", () => {
    expect(compareAppVersions("1.0.0", "1.0.0-rc.1")).toBeGreaterThan(0);
    expect(compareAppVersions("1.0.0-rc.1", "1.0.0")).toBeLessThan(0);
    expect(compareAppVersions("1.0.1-rc.1", "1.0.0")).toBeGreaterThan(0);
  });

  it("duas de pré-lançamento com os mesmos números não têm ordem", () => {
    expect(compareAppVersions("1.0.0-rc.1", "1.0.0-rc.2")).toBe(0);
  });
});

describe("hasNewerVersion", () => {
  it("abre só quando há registro e a versão atual é maior", () => {
    expect(
      hasNewerVersion({ currentVersion: "0.13.0", lastSeenVersion: "0.12.4" }),
    ).toBe(true);
    expect(
      hasNewerVersion({ currentVersion: "0.12.4", lastSeenVersion: "0.12.4" }),
    ).toBe(false);
    // Rollback de deploy: a atual é menor que a vista.
    expect(
      hasNewerVersion({ currentVersion: "0.12.3", lastSeenVersion: "0.12.4" }),
    ).toBe(false);
    expect(
      hasNewerVersion({ currentVersion: "0.13.0", lastSeenVersion: null }),
    ).toBe(false);
  });
});
