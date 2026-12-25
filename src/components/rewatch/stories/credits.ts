// Nomes que sobem nos créditos do story do personagem: o do ano no meio, com o
// resto do elenco antes e depois.
export type Credit = { person: string; character: string };

const BEFORE = 14;
const AFTER = 9;

export function arrangeCredits(
  winner: Credit,
  cast: readonly { name: string; character: string | null }[],
): { credits: Credit[]; winner: number } {
  const others = cast
    .filter((m) => m.name !== winner.person && m.character)
    .map((m) => ({ person: m.name, character: m.character! }));
  const after = Math.min(AFTER, Math.floor(others.length / 3));
  const before = Math.min(BEFORE, others.length - after);
  return {
    credits: [
      ...others.slice(0, before),
      winner,
      ...others.slice(before, before + after),
    ],
    winner: before,
  };
}
