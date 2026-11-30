// Números da navegação de páginas: sempre a primeira, a última e a página
// atual com uma vizinha de cada lado; o que sobra entre eles vira "gap"
// (reticências). Um buraco de uma só página vira o próprio número, para não
// esconder uma página atrás de reticências.
export type PageItem = number | "gap";

export function pageItems(page: number, lastPage: number): PageItem[] {
  if (lastPage <= 1) return [];
  const wanted = new Set<number>([1, lastPage]);
  for (let n = page - 1; n <= page + 1; n++) {
    if (n >= 1 && n <= lastPage) wanted.add(n);
  }
  const sorted = [...wanted].sort((a, b) => a - b);
  const items: PageItem[] = [];
  sorted.forEach((n, i) => {
    const previous = sorted[i - 1];
    if (previous !== undefined) {
      if (n - previous === 2) items.push(previous + 1);
      else if (n - previous > 2) items.push("gap");
    }
    items.push(n);
  });
  return items;
}
