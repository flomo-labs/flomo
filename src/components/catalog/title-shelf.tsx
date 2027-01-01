import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { PosterCard } from "@/components/catalog/poster-card";
import { PosterRail } from "@/components/catalog/poster-rail";

export type TitleShelfItem = {
  titleId: string;
  name: string;
  posterPath: string | null;
  posterAlt: string;
  overlay?: ReactNode;
  action?: ReactNode;
  children?: ReactNode;
};

// Lista de títulos que já estão no catálogo (id interno). A `Shelf` é a das
// referências do provedor, que só ganham id quando alguém as abre.
export function TitleShelf({ items }: { items: TitleShelfItem[] }) {
  const d = useTranslations("Discover");
  return (
    <PosterRail
      labels={{ previous: d("shelf.previous"), next: d("shelf.next") }}
    >
      {items.map((item) => (
        <li key={item.titleId}>
          <PosterCard
            href={`/titulo/${item.titleId}`}
            posterPath={item.posterPath}
            posterAlt={item.posterAlt}
            title={item.name}
            overlay={item.overlay}
            action={item.action}
          >
            {item.children}
          </PosterCard>
        </li>
      ))}
    </PosterRail>
  );
}
