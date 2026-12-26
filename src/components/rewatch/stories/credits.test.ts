import { describe, expect, it } from "vitest";
import { arrangeCredits } from "./credits";

const winner = { person: "Bryan Cranston", character: "Walter White" };
const cast = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    name: `Pessoa ${i}`,
    character: `Papel ${i}`,
  }));

describe("arrangeCredits", () => {
  it("o personagem do ano fica no meio, uma vez só", () => {
    const all = [
      { name: winner.person, character: winner.character },
      ...cast(30),
    ];
    const { credits, winner: at } = arrangeCredits(winner, all);
    expect(credits[at]).toEqual(winner);
    expect(credits.filter((c) => c.person === winner.person)).toHaveLength(1);
    expect([at, credits.length]).toEqual([14, 24]);
  });

  it("sem elenco, só ele", () => {
    expect(arrangeCredits(winner, [])).toEqual({
      credits: [winner],
      winner: 0,
    });
  });

  it("quem não tem papel não entra", () => {
    const { credits } = arrangeCredits(winner, [
      { name: "Sem papel", character: null },
    ]);
    expect(credits).toEqual([winner]);
  });
});
