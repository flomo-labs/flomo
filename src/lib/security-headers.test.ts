import { describe, expect, it } from "vitest";
import {
  contentSecurityPolicy,
  cspEnvironment,
  securityHeaders,
} from "./security-headers";

describe("securityHeaders", () => {
  it("bloqueia a página dentro de iframe de outro site", () => {
    const headers = new Map(
      securityHeaders("production").map((h) => [h.key, h.value]),
    );
    expect(headers.get("Content-Security-Policy")).toContain(
      "frame-ancestors 'none'",
    );
    expect(headers.get("X-Frame-Options")).toBe("DENY");
    expect(headers.get("X-Content-Type-Options")).toBe("nosniff");
  });

  it("aplica a política completa, sem modo de relatório", () => {
    const headers = new Map(
      securityHeaders("production").map((h) => [h.key, h.value]),
    );
    const csp = headers.get("Content-Security-Policy");
    expect(csp).toBe(contentSecurityPolicy("production"));
    expect(csp).toContain("default-src 'self'");
    expect(headers.has("Content-Security-Policy-Report-Only")).toBe(false);
    // Barraria o redirecionamento do login com Google.
    expect(csp).not.toContain("form-action");
  });

  it("libera eval só no desenvolvimento", () => {
    expect(contentSecurityPolicy("development")).toContain("'unsafe-eval'");
    expect(contentSecurityPolicy("preview")).not.toContain("'unsafe-eval'");
    expect(contentSecurityPolicy("production")).not.toContain("'unsafe-eval'");
  });

  it("aceita os pôsteres do TMDB", () => {
    expect(contentSecurityPolicy("production")).toMatch(
      /img-src [^;]*https:\/\/image\.tmdb\.org/,
    );
  });

  it("libera o script e o iframe do Turnstile", () => {
    const csp = contentSecurityPolicy("production").split("; ");
    for (const directive of ["script-src", "frame-src"]) {
      const value = csp.find((d) => d.startsWith(`${directive} `));
      expect(value?.split(" ")).toContain("https://challenges.cloudflare.com");
    }
  });

  it("libera a Vercel Toolbar no preview", () => {
    const csp = contentSecurityPolicy("preview");
    for (const [directive, source] of [
      ["script-src", "https://vercel.live"],
      ["style-src", "https://vercel.live"],
      ["img-src", "https://vercel.live"],
      ["img-src", "https://vercel.com"],
      ["font-src", "https://vercel.live"],
      ["font-src", "https://assets.vercel.com"],
      ["connect-src", "https://vercel.live"],
      ["connect-src", "wss://ws-us3.pusher.com"],
      ["frame-src", "https://vercel.live"],
    ]) {
      const value = csp.split("; ").find((d) => d.startsWith(`${directive} `));
      expect(value?.split(" ")).toContain(source);
    }
  });

  it("libera o script de depuração do Analytics só no desenvolvimento", () => {
    const source = "https://va.vercel-scripts.com";
    expect(contentSecurityPolicy("development")).toContain(source);
    expect(contentSecurityPolicy("preview")).not.toContain(source);
    expect(contentSecurityPolicy("production")).not.toContain(source);
  });

  it.each(["production", "development"] as const)(
    "não libera a Vercel Toolbar em %s",
    (environment) => {
      const values = securityHeaders(environment)
        .map((h) => h.value)
        .join(" ");
      expect(values).not.toMatch(/vercel\.(live|com)|pusher/);
    },
  );
});

describe("cspEnvironment", () => {
  it.each([
    [{ NODE_ENV: "development" }, "development"],
    [{ NODE_ENV: "production", VERCEL_ENV: "preview" }, "preview"],
    [{ NODE_ENV: "production", VERCEL_ENV: "production" }, "production"],
    [{ NODE_ENV: "production" }, "production"],
  ])("lê %o como %s", (env, expected) => {
    expect(cspEnvironment(env)).toBe(expected);
  });
});
