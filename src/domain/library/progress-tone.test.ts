import { describe, expect, it } from "vitest";
import { progressTone } from "./progress-tone";

describe("progressTone", () => {
  it("assistindo e quero ver usam a cor da marca", () => {
    expect(progressTone("watching", false)).toBe("watching");
    expect(progressTone("watchlist", false)).toBe("watching");
  });

  it("assistida: em dia se a série segue, concluída se terminou", () => {
    expect(progressTone("watched", false)).toBe("upToDate");
    expect(progressTone("watched", true)).toBe("completed");
  });

  it("pausada e abandonada têm a própria cor, terminada ou não", () => {
    expect(progressTone("paused", true)).toBe("paused");
    expect(progressTone("dropped", false)).toBe("dropped");
  });
});
