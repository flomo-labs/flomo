import { describe, expect, it } from "vitest";
import { ratingDistribution, topGenres } from "./get-detail";

const g = (
  source: "app" | "imported",
  isMovie: boolean,
  id: string,
  total: number,
) => ({ source, isMovie, genreId: id, genreName: id.toUpperCase(), total });

describe("topGenres", () => {
  const rows = [
    g("app", false, "a", 2),
    g("imported", false, "a", 3),
    g("app", false, "b", 4),
    g("app", true, "c", 9),
  ];
  it("soma as origens ligadas e filtra o tipo", () => {
    expect(topGenres(rows, false, ["app", "imported"])).toEqual([
      { genreId: "a", name: "A", total: 5 },
      { genreId: "b", name: "B", total: 4 },
    ]);
  });
  it("só app com o interruptor desligado e corta no limite", () => {
    expect(topGenres(rows, false, ["app"], 1)).toEqual([
      { genreId: "b", name: "B", total: 4 },
    ]);
  });
});

describe("ratingDistribution", () => {
  it("devolve 10 posições por tipo e origem", () => {
    const rows = [
      { source: "app" as const, isMovie: true, halfStars: 10, total: 2 },
      { source: "imported" as const, isMovie: true, halfStars: 10, total: 1 },
      { source: "app" as const, isMovie: false, halfStars: 1, total: 5 },
    ];
    expect(ratingDistribution(rows, true, ["app"])[9]).toBe(2);
    expect(ratingDistribution(rows, true, ["app", "imported"])[9]).toBe(3);
    expect(ratingDistribution(rows, false, ["app"])[0]).toBe(5);
  });
});
