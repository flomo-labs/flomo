import { describe, expect, it } from "vitest";
import { parseCsv } from "./csv";

describe("parseCsv", () => {
  it("lê cabeçalho, aspas, vírgula e quebra de linha dentro de aspas", () => {
    const rows = parseCsv('a,b\r\n1,"x, ""y""\nz"\r\n\r\n2,\r\n');
    expect(rows).toEqual([
      { a: "1", b: 'x, "y"\nz' },
      { a: "2", b: "" },
    ]);
  });
  it("ignora o BOM e devolve vazio sem linhas", () => {
    expect(parseCsv("﻿a\n1")).toEqual([{ a: "1" }]);
    expect(parseCsv("")).toEqual([]);
  });
});
