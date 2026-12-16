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

  it("sem reação da pessoa nenhum chip mostra número", () => {
    render(
      <ReactionChips
        selected={[]}
        counts={{ tenso: 3 }}
        labels={labels}
        groupLabel="Como foi?"
        onToggle={() => {}}
      />,
    );
    expect(screen.queryByText("3")).toBeNull();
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

describe("CharacterVoteList (#615, #886)", () => {
  const candidates = [
    { personId: "1", name: "Ana Lima", character: "Clara", profilePath: null },
    { personId: "2", name: "Beto Reis", character: null, profilePath: null },
    { personId: "3", name: "Caio Dias", character: "Duda", profilePath: null },
  ];
  const names = () =>
    screen.getAllByRole("button").map((b) => b.textContent ?? "");
  const list = (
    selectedId: string | null,
    counts: Record<string, number>,
    onSelect = () => {},
  ) => (
    <CharacterVoteList
      candidates={candidates}
      selectedId={selectedId}
      counts={counts}
      groupLabel="Favorito"
      orderAnnouncement="Reordenada"
      onSelect={onSelect}
    />
  );

  it("marca o escolhido, mostra votos e chama onSelect", () => {
    const onSelect = vi.fn();
    render(list("1", { "1": 1, "2": 4 }, onSelect));
    const buttons = screen.getAllByRole("button");
    expect(buttons[0].textContent).toContain("Beto Reis");
    const clara = buttons.find((b) => b.textContent?.includes("Clara"));
    expect(clara?.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText("4")).toBeTruthy();
    fireEvent.click(buttons[0]);
    expect(onSelect).toHaveBeenCalledWith(candidates[1]);
  });

  it("antes do voto mantém a ordem do elenco e não mostra números", () => {
    render(list(null, { "2": 4, "3": 9 }));
    expect(names().map((n) => n.slice(1, 5))).toEqual(["Clar", "Beto", "Duda"]);
    expect(screen.queryByText("4")).toBeNull();
    expect(screen.queryByText("9")).toBeNull();
  });

  it("depois do voto ordena por votos e desempata pelo nome", () => {
    render(list("1", { "1": 2, "2": 2, "3": 5 }));
    expect(names().map((n) => n.slice(1, 5))).toEqual(["Duda", "Beto", "Clar"]);
  });

  it("sem votos além do escolhido mantém os sem voto na ordem do elenco", () => {
    render(list("3", { "3": 1 }));
    expect(names().map((n) => n.slice(1, 5))).toEqual(["Duda", "Clar", "Beto"]);
  });

  it("tirar o voto volta à ordem neutra e esconde os números", () => {
    const { rerender } = render(list("3", { "3": 5, "1": 1 }));
    expect(screen.getByText("5")).toBeTruthy();
    rerender(list(null, { "3": 4, "1": 1 }));
    expect(names().map((n) => n.slice(1, 5))).toEqual(["Clar", "Beto", "Duda"]);
    expect(screen.queryByText("4")).toBeNull();
  });
});
