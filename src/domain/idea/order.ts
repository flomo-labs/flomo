import type { IdeaSort } from "@/contracts/idea";
import type { Idea } from "./ports";

// Ordem da lista de ideias (#265). Espelha o `order by` de `app.ideas_list`
// (migrations 0082 e 0090), que é quem de fato ordena; o teste de integração confere
// que os dois dão o mesmo resultado.
//
// 1. Todas as `in_development` primeiro: pela ordem manual, depois progresso
//    (maior primeiro, sem progresso por último) e depois votos.
// 2. As demais: em `top`, pela ordem manual e depois votos; em `recent`, da
//    mais nova para a mais antiga. Desempate final: a mais antiga primeiro.
// A ordem manual só existe para a moderação (#933): a lista pública não a
// devolve, então `manualPosition` vem só de quem lê a fila.
type Orderable = Pick<
  Idea,
  "status" | "progress" | "voteCount" | "createdAt"
> & { manualPosition?: number | null };

export function compareIdeas(sort: IdeaSort) {
  return (a: Orderable, b: Orderable): number => {
    const aDev = a.status === "in_development";
    const bDev = b.status === "in_development";
    if (aDev !== bDev) return aDev ? -1 : 1;
    if (sort === "top" || aDev) {
      const byPosition =
        (a.manualPosition ?? Infinity) - (b.manualPosition ?? Infinity);
      if (byPosition) return byPosition;
    }
    if (aDev && bDev) {
      const byProgress = (b.progress ?? -1) - (a.progress ?? -1);
      if (byProgress !== 0) return byProgress;
    }
    if (sort === "top" || aDev) {
      const byVotes = b.voteCount - a.voteCount;
      if (byVotes !== 0) return byVotes;
    } else {
      const byNewest = b.createdAt.getTime() - a.createdAt.getTime();
      if (byNewest !== 0) return byNewest;
    }
    return a.createdAt.getTime() - b.createdAt.getTime();
  };
}

export function orderIdeas<T extends Orderable>(
  ideas: readonly T[],
  sort: IdeaSort,
): T[] {
  return [...ideas].sort(compareIdeas(sort));
}

type Movable = Pick<Idea, "id" | "status"> & { manualPosition: number | null };

// Sobe (-1) ou desce (1) uma ideia na página (#934). `ideas` são as publicadas
// e ainda não lançadas, na ordem da página. A troca só vale dentro do mesmo
// bloco (em desenvolvimento, ou as demais), e a sequência devolvida vai, em
// cada bloco, até a última que precisa de posição: o resto continua seguindo
// progresso e votos. Nulo quando não há para onde mover.
export function moveIdea(
  ideas: readonly Movable[],
  id: string,
  delta: -1 | 1,
): string[] | null {
  const blocks = [true, false].map((dev) =>
    ideas.filter((i) => (i.status === "in_development") === dev),
  );
  let moved = false;
  const ids = blocks.flatMap((block) => {
    const next = [...block];
    const from = next.findIndex((i) => i.id === id);
    const to = from + delta;
    let last = -1;
    const a = next[from];
    const b = next[to];
    if (a && b) {
      next[from] = b;
      next[to] = a;
      moved = true;
      last = Math.max(from, to);
    }
    next.forEach((idea, index) => {
      if (idea.manualPosition !== null && index > last) last = index;
    });
    return next.slice(0, last + 1).map((i) => i.id);
  });
  return moved ? ids : null;
}
