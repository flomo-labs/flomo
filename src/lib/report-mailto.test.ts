import { describe, expect, it } from "vitest";
import { buildReportMailto, fillReportTemplate } from "./report-mailto";

describe("buildReportMailto", () => {
  it("codifica assunto e corpo, com quebras de linha e acentos", () => {
    const href = buildReportMailto(
      "a@b.co",
      "Denúncia",
      "Linha 1\nLinha 2 & mais",
    );
    expect(href).toBe(
      "mailto:a@b.co?subject=Den%C3%BAncia&body=Linha%201%0ALinha%202%20%26%20mais",
    );
  });
});

describe("fillReportTemplate", () => {
  it("troca as chaves conhecidas e mantém as desconhecidas", () => {
    expect(
      fillReportTemplate("Página: {url} / {id} / {outra}", {
        url: "https://x.y/z",
        id: "42",
      }),
    ).toBe("Página: https://x.y/z / 42 / {outra}");
  });
});
