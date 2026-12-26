import type { ReactNode } from "react";

// Lista de títulos em linhas (visão Lista das bibliotecas), um por título.
export function TitleRows<T extends { titleId: string }>({
  items,
  children,
}: {
  items: readonly T[];
  children: (item: T) => ReactNode;
}) {
  return (
    <ul className="flex flex-col gap-3">
      {items.map((item) => (
        <li key={item.titleId}>{children(item)}</li>
      ))}
    </ul>
  );
}
