import type { ReactNode } from "react";
import { PosterCard } from "@/components/catalog/poster-card";
import { RewatchCard } from "./rewatch-card";

// Fileira de até cinco pôsteres que abrem a página do título. No celular rola
// para o lado, e o pôster cortado na borda mostra que há mais.
export function PosterRowCard({
  label,
  note,
  items,
}: {
  label: string;
  note: string;
  items: {
    titleId: string;
    name: string;
    posterPath: string | null;
    posterAlt: string;
    detail: ReactNode;
  }[];
}) {
  return (
    <RewatchCard label={label} note={note} className="md:min-w-96">
      <ol className="-mx-5 flex gap-3 overflow-x-auto px-5 [scrollbar-width:none]">
        {items.map((item) => (
          <li key={item.titleId} className="w-23 shrink-0">
            <PosterCard
              href={`/titulo/${item.titleId}`}
              posterPath={item.posterPath}
              posterAlt={item.posterAlt}
              title={item.name}
              titleLines="auto"
            >
              <span className="text-caption text-rewatch-soft">
                {item.detail}
              </span>
            </PosterCard>
          </li>
        ))}
      </ol>
    </RewatchCard>
  );
}
