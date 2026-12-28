import type { ComparisonAnswer } from "@/contracts/rating";

// Busca da nota por comparação: parte das 10 notas possíveis (meias estrelas,
// 1 a 10) e cada resposta corta o que sobrou. Regras em
// docs/regras-de-negocio.md, seção Avaliações.

export const MAX_ROUNDS = 4;
export const MIN_RATED = 5;
export const MIN_DISTINCT_RATINGS = 3;

export type ComparisonItem = { titleId: string; episodeId: string | null };
export type RatedItem = ComparisonItem & { halfStars: number };
export type Answered = ComparisonItem & {
  otherHalfStars: number;
  answer: ComparisonAnswer;
};

export type SearchStep =
  | { status: "ask"; other: RatedItem; round: number }
  | { status: "done"; halfStars: number }
  // Todos os itens oferecidos foram pulados: não há o que sugerir.
  | { status: "inconclusive" };

export function sameItem(a: ComparisonItem, b: ComparisonItem) {
  return a.titleId === b.titleId && a.episodeId === b.episodeId;
}

// `candidates` vem na ordem de preferência: dentro de uma faixa de nota vale o
// primeiro ainda não oferecido. `answers` vem na ordem em que foram dadas.
export function nextStep(candidates: RatedItem[], answers: Answered[]): SearchStep {
  let low = 1;
  let high = 10;
  let rounds = 0;
  for (const { answer, otherHalfStars } of answers) {
    if (answer === "skip") continue;
    if (answer === "same") return { status: "done", halfStars: otherHalfStars };
    rounds += 1;
    if (answer === "subject") low = Math.max(low, otherHalfStars + 1);
    else high = Math.min(high, otherHalfStars - 1);
  }

  const middle = (low + high) / 2;
  if (rounds < MAX_ROUNDS) {
    let best: RatedItem | undefined;
    for (const item of candidates) {
      if (item.halfStars < low || item.halfStars > high) continue;
      if (answers.some((a) => sameItem(a, item))) continue;
      const distance = Math.abs(item.halfStars - middle);
      const bestDistance = best ? Math.abs(best.halfStars - middle) : Infinity;
      // No empate de distância fica a nota mais baixa.
      if (
        distance < bestDistance ||
        (distance === bestDistance && item.halfStars < best!.halfStars)
      ) {
        best = item;
      }
    }
    if (best) return { status: "ask", other: best, round: rounds + 1 };
  }

  if (rounds === 0) return { status: "inconclusive" };
  return {
    status: "done",
    halfStars: Math.min(10, Math.max(1, Math.round(middle))),
  };
}
