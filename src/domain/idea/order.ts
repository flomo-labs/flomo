import type { IdeaSort } from "@/contracts/idea";
import type { Idea } from "./ports";

// Ordem da lista de ideias (#265). Espelha o `order by` de `app.ideas_list`
// (migration 0083), que é quem de fato ordena; o teste de integração confere
// que os dois dão o mesmo resultado.
//
// 1. Todas as `in_development` primeiro: por progresso (maior primeiro, sem
//    progresso por último) e depois votos.
// 2. As demais: em `top`, por votos; em `recent`, da mais nova para a mais
//    antiga. Desempate final: a mais antiga primeiro.
export function compareIdeas(sort: IdeaSort) {
  return (a: Idea, b: Idea): number => {
    const aDev = a.status === "in_development";
    const bDev = b.status === "in_development";
    if (aDev !== bDev) return aDev ? -1 : 1;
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

export function orderIdeas(ideas: readonly Idea[], sort: IdeaSort): Idea[] {
  return [...ideas].sort(compareIdeas(sort));
}
