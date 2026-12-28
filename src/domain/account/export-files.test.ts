import { describe, expect, it } from "vitest";
import { buildExportFiles } from "./export-files";

const account = {
  email: "pessoa@example.com",
  generatedAt: new Date("2026-12-28T12:00:00Z"),
};

function file(name: string, data: Parameters<typeof buildExportFiles>[0]) {
  return buildExportFiles(data, account).find((f) => f.name === name)!.content;
}

describe("arquivos da exportação", () => {
  it("leva tudo no JSON, com o e-mail e a data", () => {
    const json = JSON.parse(file("dados.json", { bloqueios: [{ a: 1 }] }));
    expect(json).toEqual({
      geradoEm: "2026-12-28T12:00:00.000Z",
      email: "pessoa@example.com",
      bloqueios: [{ a: 1 }],
    });
  });

  it("escapa vírgula e aspas e não deixa o texto virar fórmula", () => {
    const content = file("notas.csv", {
      notas: [
        { titulo: 'Um, "Dois"', tipo: "tv", tmdbId: 1399, halfStars: 9 },
        { titulo: "=SOMA(A1)", halfStars: 2 },
      ],
    });
    expect(content.split("\r\n").slice(1, 3)).toEqual([
      '"Um, ""Dois""",tv,1399,,,4.5,',
      "'=SOMA(A1),,,,,1,",
    ]);
  });
});
