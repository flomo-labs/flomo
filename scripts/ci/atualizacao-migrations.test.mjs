import { describe, expect, it } from "vitest";

import { perdas, ultimaTagOficial, urlLocal } from "./atualizacao-migrations.mjs";

describe("ultimaTagOficial", () => {
  it("pega a maior versão, com ou sem v, sem pré-lançamento", () => {
    expect(ultimaTagOficial(["v0.12.4", "0.9.0", "0.21.0", "0.22.0-beta.1", "0.3.0", ""])).toBe("0.21.0");
    expect(ultimaTagOficial(["v0.12.4", "v0.13.0-beta.3"])).toBe("v0.12.4");
    expect(ultimaTagOficial([])).toBeNull();
  });
});

describe("perdas", () => {
  it("aceita tabela nova e linhas a mais", () => {
    expect(perdas({ "public.a": 2 }, { "public.a": 3, "public.b": 0 }, {})).toEqual([]);
  });

  it("acusa linha a menos e tabela que sumiu com dado", () => {
    const erros = perdas({ "public.a": 2, "public.b": 1, "public.c": 0 }, { "public.a": 1 }, {});
    expect(erros).toEqual([
      "public.a tinha 2 linha(s) e ficou com 1",
      "public.b sumiu e tinha 1 linha(s)",
    ]);
  });

  it("respeita a perda esperada", () => {
    expect(perdas({ "public.a": 2 }, {}, { "public.a": "tabela substituída" })).toEqual([]);
  });
});

describe("urlLocal", () => {
  it("recusa host remoto e parâmetros que trocam o destino", () => {
    expect(() => urlLocal("postgres://u:s@db.example.com:5432/postgres")).toThrow();
    expect(() => urlLocal("postgres://u:s@localhost:5432/postgres?host=db.example.com")).toThrow();
    expect(urlLocal("postgres://u:s@localhost:5432/postgres").hostname).toBe("localhost");
  });
});
