import { describe, expect, it } from "vitest";
import { moveIdea } from "./order";

const idea = (
  id: string,
  manualPosition: number | null = null,
  status: "open" | "in_development" = "open",
) => ({ id, status, manualPosition });

describe("moveIdea", () => {
  const page = [
    idea("dev1", null, "in_development"),
    idea("dev2", null, "in_development"),
    idea("a"),
    idea("b"),
    idea("c"),
    idea("d"),
  ];

  it("troca com a vizinha e posiciona só até onde precisa", () => {
    expect(moveIdea(page, "b", -1)).toEqual(["b", "a"]);
    expect(moveIdea(page, "b", 1)).toEqual(["a", "c", "b"]);
  });

  it("não atravessa o bloco de em desenvolvimento", () => {
    expect(moveIdea(page, "a", -1)).toBeNull();
    expect(moveIdea(page, "dev2", 1)).toBeNull();
    expect(moveIdea(page, "d", 1)).toBeNull();
  });

  it("mantém as posições que já existiam, nos dois blocos", () => {
    const ordered = [
      idea("dev1", 1, "in_development"),
      idea("a", 2),
      idea("b", 3),
      idea("c", 4),
      idea("d"),
    ];
    expect(moveIdea(ordered, "a", 1)).toEqual(["dev1", "b", "a", "c"]);
  });
});
