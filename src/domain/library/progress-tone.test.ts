import { describe, expect, it } from "vitest";
import { progressTone } from "./progress-tone";

describe("progressTone", () => {
  it("assistindo e quero ver usam a cor da marca", () => {
    expect(progressTone("watching", false, false)).toBe("watching");
    expect(progressTone("watchlist", false, false)).toBe("watching");
  });

  it("assistida: em dia se a série segue, concluída se terminou", () => {
    expect(progressTone("watched", false, false)).toBe("upToDate");
    expect(progressTone("watched", true, false)).toBe("completed");
  });

  it("pausada e abandonada têm a própria cor, terminada ou não", () => {
    expect(progressTone("paused", true, false)).toBe("paused");
    expect(progressTone("dropped", false, false)).toBe("dropped");
  });

  it("com todos os lançados vistos, mostra em dia sem mudar a situação", () => {
    expect(progressTone("watching", false, true)).toBe("upToDate");
    expect(progressTone("watching", true, true)).toBe("completed");
    expect(progressTone("paused", false, true)).toBe("paused");
    expect(progressTone("dropped", false, true)).toBe("dropped");
  });
});
