import type { ReactNode } from "react";
import { PosterCard } from "@/components/catalog/poster-card";
import { POSTER_GRID_CLASS } from "@/components/catalog/poster-grid";

export type TitleShelfItem = {
  titleId: string;
  name: string;
  posterPath: string | null;
  posterAlt: string;
  overlay?: ReactNode;
  children?: ReactNode;
};

// Prateleira de títulos que já estão no catálogo (id interno). A `Shelf` é a
// das referências do provedor, que só ganham id quando alguém as abre.
export function TitleShelf({ items }: { items: TitleShelfItem[] }) {
  return (
    <ol className={POSTER_GRID_CLASS}>
      {items.map((item) => (
        <li key={item.titleId}>
          <PosterCard
            href={`/titulo/${item.titleId}`}
            posterPath={item.posterPath}
            posterAlt={item.posterAlt}
            title={item.name}
            overlay={item.overlay}
          >
            {item.children}
          </PosterCard>
        </li>
      ))}
    </ol>
  );
}
