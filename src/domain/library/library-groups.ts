import type { LibraryItem } from "./ports";
import type { LibraryStatus } from "./values";

// Ordem das sub-listas da Biblioteca dentro de cada seção (séries e filmes).
export const GROUP_ORDER: readonly LibraryStatus[] = [
  "watching",
  "watchlist",
  "paused",
  "dropped",
  "watched",
];

// Genérico para servir também à biblioteca de outra pessoa (só precisa de
// situação e tipo).
type Groupable = { status: LibraryStatus; mediaType: string };

export type LibraryGroup<T extends Groupable = LibraryItem> = {
  status: LibraryStatus;
  items: T[];
};
export type LibrarySections<T extends Groupable = LibraryItem> = {
  series: LibraryGroup<T>[];
  movies: LibraryGroup<T>[];
};

function groupByStatus<T extends Groupable>(items: T[]): LibraryGroup<T>[] {
  return GROUP_ORDER.map((status) => ({
    status,
    items: items.filter((i) => i.status === status),
  })).filter((g) => g.items.length > 0);
}

// Divide a lista da Biblioteca em séries e filmes e, em cada um, em sub-listas
// por situação. Mantém a ordem dos itens e omite sub-lista vazia.
export function groupLibrary<T extends Groupable>(
  items: T[],
): LibrarySections<T> {
  return {
    series: groupByStatus(items.filter((i) => i.mediaType === "tv")),
    movies: groupByStatus(items.filter((i) => i.mediaType === "movie")),
  };
}

// Ordem da visão geral: séries antes de filmes e, em cada tipo, as situações na
// ordem da Biblioteca.
export function sortOverviewGroups<T extends Groupable>(groups: T[]): T[] {
  const position = (g: T) =>
    (g.mediaType === "tv" ? 0 : GROUP_ORDER.length) +
    GROUP_ORDER.indexOf(g.status);
  return [...groups].sort((a, b) => position(a) - position(b));
}
