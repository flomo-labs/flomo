import type { ReactNode } from "react";
import { POSTER_GRID_CLASS } from "@/components/catalog/poster-grid";
import { cn } from "@/lib/utils";

// Grade de títulos das bibliotecas (a própria e a de outra pessoa): as colunas
// de `POSTER_GRID_CLASS`, um item por título.
export function TitleGrid<T extends { titleId: string }>({
  items,
  className,
  children,
}: {
  items: readonly T[];
  className?: string;
  children: (item: T) => ReactNode;
}) {
  return (
    <ul className={cn(POSTER_GRID_CLASS, className)}>
      {items.map((item) => (
        <li key={item.titleId}>{children(item)}</li>
      ))}
    </ul>
  );
}
