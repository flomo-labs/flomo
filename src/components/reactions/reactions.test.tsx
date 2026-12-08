// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { REACTIONS, type Reaction } from "@/contracts/reaction";
import { CharacterVoteList } from "./character-vote-list";
import { ReactionChips } from "./reaction-chips";

afterEach(cleanup);

const labels = Object.fromEntries(
  REACTIONS.map((r) => [r, r.toUpperCase()]),
) as Record<Reaction, string>;

describe("ReactionChips (#615)", () => {
  it("mostra as 10 reações, com as escolhidas marcadas e a contagem", () => {
    render(
      <ReactionChips
        selected={["tenso", "triste"]}
        counts={{ tenso: 3 }}
        labels={labels}
        groupLabel="Como foi?"
        onToggle={() => {}}
      />,
    );
    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(10);
    const pressed = buttons.filter(
      (b) => b.getAttribute("aria-pressed") === "true",
    );
    expect(pressed.map((b) => b.textContent)).toEqual([
      expect.stringContaining("TENSO"),
      expect.stringContaining("TRISTE"),
    ]);
    expect(screen.getByText("3")).toBeTruthy();
  });

  it("clicar chama onToggle com a reação", () => {
    const onToggle = vi.fn();
    render(
      <ReactionChips
        selected={[]}
        counts={{}}
        labels={labels}
        groupLabel="Como foi?"
        onToggle={onToggle}
      />,
    );
    fireEvent.click(screen.getByText("COM_RAIVA"));
    expect(onToggle).toHaveBeenCalledWith("com_raiva");
  });
});

describe("CharacterVoteList (#615)", () => {
  const candidates = [
    { personId: "1", name: "Ana Lima", character: "Clara", profilePath: null },
    { personId: "2", name: "Beto Reis", character: null, profilePath: null },
  ];

  it("marca o escolhido, mostra votos e chama onSelect", () => {
    const onSelect = vi.fn();
    render(
      <CharacterVoteList
        candidates={candidates}
        selectedId="1"
        counts={{ "2": 4 }}
        groupLabel="Favorito"
        onSelect={onSelect}
      />,
    );
    const [first, second] = screen.getAllByRole("button");
    expect(first.getAttribute("aria-pressed")).toBe("true");
    expect(second.getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByText("4")).toBeTruthy();
    expect(screen.getByText("Clara")).toBeTruthy();
    fireEvent.click(second);
    expect(onSelect).toHaveBeenCalledWith(candidates[1]);
  });
});
