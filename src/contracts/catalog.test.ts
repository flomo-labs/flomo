import { describe, expect, it } from "vitest";
import { catalogDiscoverInputSchema, SHELF_PROVIDERS } from "./catalog";

describe("SHELF_PROVIDERS", () => {
  it("está em ordem alfabética, sem repetição", () => {
    const names = SHELF_PROVIDERS.map((p) => p.name);
    expect(names).toEqual(
      [...names].sort((a, b) => a.localeCompare(b, "pt-BR")),
    );
    expect(new Set(SHELF_PROVIDERS.map((p) => p.id)).size).toBe(names.length);
    expect(names[0]).toBe("Apple TV");
  });

  it("usa o artigo de cada marca (na Netflix, no Apple TV)", () => {
    const feminine = SHELF_PROVIDERS.filter((p) => p.feminine).map(
      (p) => p.name,
    );
    expect(feminine).toEqual(["HBO Max", "Netflix"]);
  });
});

describe("catalogDiscoverInputSchema", () => {
  it("usa os padrões: página 1, sem gêneros, mais votados", () => {
    expect(catalogDiscoverInputSchema.parse({})).toEqual({
      page: 1,
      genres: [],
      sort: "votes",
    });
  });

  it("aceita os valores vindos da URL como texto", () => {
    const parsed = catalogDiscoverInputSchema.parse({
      page: "3",
      year: "2019",
      minRating: "3.5",
    });
    expect(parsed).toMatchObject({ page: 3, year: 2019, minRating: "3.5" });
  });

  it("recusa passo de nota, gênero e serviço fora das listas e mais de 2 gêneros", () => {
    for (const input of [
      { minRating: "2.2" },
      { maxRating: "6" },
      { genres: ["x"] },
      { providerId: "1" },
      { genres: ["acao", "drama", "crime"] },
    ]) {
      expect(catalogDiscoverInputSchema.safeParse(input).success).toBe(false);
    }
  });

  it("aceita a faixa de nota e recusa mínimo acima do máximo", () => {
    for (const input of [
      { minRating: "0", maxRating: "5" },
      { minRating: "3", maxRating: "3" },
      { maxRating: "2.5" },
    ]) {
      expect(catalogDiscoverInputSchema.safeParse(input).success).toBe(true);
    }
    const inverted = catalogDiscoverInputSchema.safeParse({
      minRating: "4",
      maxRating: "3.5",
    });
    expect(inverted.error?.issues[0].message).toBe(
      "A nota mínima não pode passar da máxima.",
    );
  });

  it("o ano máximo é o do ano seguinte, conferido na hora", () => {
    const next = new Date().getFullYear() + 1;
    expect(catalogDiscoverInputSchema.safeParse({ year: next }).success).toBe(
      true,
    );
    expect(
      catalogDiscoverInputSchema.safeParse({ year: next + 1 }).success,
    ).toBe(false);
  });

  it("faixa de anos e ano exato não se combinam", () => {
    expect(
      catalogDiscoverInputSchema.safeParse({ yearBand: "2010s", year: 2012 })
        .success,
    ).toBe(false);
  });
});
