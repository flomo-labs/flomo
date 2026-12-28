import type { ComparisonAnswer } from "@/contracts/rating";

// Busca da nota por comparação: parte das 10 notas possíveis (meias estrelas,
// 1 a 10) e cada resposta corta o que sobrou. Regras em
// docs/regras-de-negocio.md, seção Avaliações.

export const MAX_ROUNDS = 4;
export const MIN_RATED = 5;
export const MIN_DISTINCT_RATINGS = 3;

export type ComparisonItem = { titleId: string; episodeId: string | null };
export type RatedItem = ComparisonItem & {
  halfStars: number;
  // Oferecido antes dos demais, em qualquer nota dentro do que sobrou (os
  // episódios da mesma série).
  preferred?: boolean;
};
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

// O que as respostas deixam de notas possíveis. `same` não corta nada.
export function remainingRange(answers: Answered[]) {
  let low = 1;
  let high = 10;
  for (const { answer, otherHalfStars } of answers) {
    if (answer === "subject") low = Math.max(low, otherHalfStars + 1);
    if (answer === "other") high = Math.min(high, otherHalfStars - 1);
  }
  return { low, high };
}

// `candidates` vem na ordem de preferência: dentro de uma faixa de nota vale o
// primeiro ainda não oferecido. `answers` vem na ordem em que foram dadas.
export function nextStep(candidates: RatedItem[], answers: Answered[]): SearchStep {
  let rounds = 0;
  for (const { answer, otherHalfStars } of answers) {
    if (answer === "skip") continue;
    if (answer === "same") return { status: "done", halfStars: otherHalfStars };
    rounds += 1;
  }

  const { low, high } = remainingRange(answers);
  const middle = (low + high) / 2;
  if (rounds < MAX_ROUNDS) {
    const open = candidates.filter(
      (item) =>
        item.halfStars >= low &&
        item.halfStars <= high &&
        !answers.some((a) => sameItem(a, item)),
    );
    const preferred = open.filter((item) => item.preferred);
    // A mais perto do meio e, no empate, a mais baixa. A ordenação é estável:
    // dentro da mesma nota vale a ordem de `candidates`.
    const [best] = (preferred.length ? preferred : open).sort(
      (a, b) =>
        Math.abs(a.halfStars - middle) - Math.abs(b.halfStars - middle) ||
        a.halfStars - b.halfStars,
    );
    if (best) return { status: "ask", other: best, round: rounds + 1 };
  }

  if (rounds === 0) return { status: "inconclusive" };
  return {
    status: "done",
    halfStars: Math.min(10, Math.max(1, Math.round(middle))),
  };
}
