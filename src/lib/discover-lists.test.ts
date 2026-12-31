import { describe, expect, it } from "vitest";
import { mergeListOrder, moveList } from "./discover-lists";

describe("moveList", () => {
  it("move o item e respeita os limites", () => {
    expect(moveList(["a", "b", "c"], "c", 0)).toEqual(["c", "a", "b"]);
    expect(moveList(["a", "b", "c"], "a", 9)).toEqual(["b", "c", "a"]);
    expect(moveList(["a", "b", "c"], "a", -1)).toEqual(["a", "b", "c"]);
  });
});

describe("mergeListOrder", () => {
  it("mantém no lugar as listas que a pessoa não vê", () => {
    expect(
      mergeListOrder(
        ["trending", "friends_watched", "now_playing"],
        ["now_playing", "trending"],
      ),
    ).toEqual(["now_playing", "friends_watched", "trending"]);
  });
});
