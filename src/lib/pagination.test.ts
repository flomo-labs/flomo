import { describe, expect, it } from "vitest";
import { pageItems } from "./pagination";

describe("pageItems", () => {
  it("uma página só: nada", () => {
    expect(pageItems(1, 1)).toEqual([]);
  });
  it("poucas páginas: todas", () => {
    expect(pageItems(2, 4)).toEqual([1, 2, 3, 4]);
    expect(pageItems(1, 5)).toEqual([1, 2, "gap", 5]);
  });
  it("começo, meio e fim com reticências", () => {
    expect(pageItems(1, 20)).toEqual([1, 2, "gap", 20]);
    expect(pageItems(10, 20)).toEqual([1, "gap", 9, 10, 11, "gap", 20]);
    expect(pageItems(20, 20)).toEqual([1, "gap", 19, 20]);
  });
  it("buraco de uma página vira o número", () => {
    expect(pageItems(4, 8)).toEqual([1, 2, 3, 4, 5, "gap", 8]);
    expect(pageItems(5, 8)).toEqual([1, "gap", 4, 5, 6, 7, 8]);
  });
});
