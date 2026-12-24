import { describe, expect, it } from "vitest";
import { storyName } from "./story-text";

describe("storyName", () => {
  it.each([
    ["Maria Souza", "Maria Souza"],
    ["Maria 🎬 Souza ❤️", "Maria Souza"],
    ["João 2", "João 2"],
    ["🇧🇷👍🏽", null],
    [null, null],
  ])("%s vira %s", (input, expected) => {
    expect(storyName(input)).toBe(expected);
  });
});
