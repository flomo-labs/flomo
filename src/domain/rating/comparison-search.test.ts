import { describe, expect, it } from "vitest";
import { type Answered, nextStep, type RatedItem } from "./comparison-search";

const item = (halfStars: number, n = 0): RatedItem => ({
  titleId: `${halfStars}-${n}`,
  episodeId: null,
  halfStars,
});
const all = Array.from({ length: 10 }, (_, i) => item(i + 1));

// Responde como quem daria a nota `target` e devolve a sugestão.
function play(candidates: RatedItem[], target: number) {
  const answers: Answered[] = [];
  for (;;) {
    const step = nextStep(candidates, answers);
    if (step.status !== "ask") return { step, rounds: answers.length };
    const k = step.other.halfStars;
    answers.push({
      ...step.other,
      otherHalfStars: k,
      answer: target === k ? "same" : target > k ? "subject" : "other",
    });
  }
}

describe("nextStep", () => {
  it.each(all.map((r) => r.halfStars))("chega à nota %i em até 4 perguntas", (target) => {
    const { step, rounds } = play(all, target);
    expect(step).toEqual({ status: "done", halfStars: target });
    expect(rounds).toBeLessThanOrEqual(4);
  });

  it("com faixas vazias sugere o meio do que sobrou", () => {
    const sparse = [item(2), item(5), item(9)];
    // Acima de 5 e abaixo de 9: sobram 6, 7 e 8.
    expect(play(sparse, 7).step).toEqual({ status: "done", halfStars: 7 });
  });

  it("melhor que a nota máxima sugere a máxima, pior que a mínima a mínima", () => {
    expect(play([item(10)], 11).step).toEqual({ status: "done", halfStars: 10 });
    expect(play([item(1)], 0).step).toEqual({ status: "done", halfStars: 1 });
  });

  it("oferece o item preferido antes, mesmo mais longe do meio", () => {
    const series = { ...item(9), preferred: true };
    expect(nextStep([item(5), series], [])).toMatchObject({ other: series });
  });

  it("pular troca o item sem contar rodada, e pular tudo não sugere nada", () => {
    const two = [item(5, 1), item(5, 2)];
    const skip = (r: RatedItem): Answered => ({ ...r, otherHalfStars: 5, answer: "skip" });
    expect(nextStep(two, [skip(two[0])])).toEqual({ status: "ask", other: two[1], round: 1 });
    expect(nextStep(two, two.map(skip))).toEqual({ status: "inconclusive" });
  });
});
