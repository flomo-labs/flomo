import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { PosterCard } from "@/components/catalog/poster-card";
import { POSTER_GRID_CLASS } from "@/components/catalog/poster-grid";
import { PosterRail } from "@/components/catalog/poster-rail";
import { Skeleton } from "@/components/ui/skeleton";
import type { SearchItem } from "@/domain/catalog/types";
import { titleRefPath } from "@/lib/title-paths";
import { cn } from "@/lib/utils";

// Lista de pôsteres do Descobrir: cada item abre a página do título.
// `ranked` mostra a posição (Top 10) no canto do pôster.
export async function Shelf({
  items,
  ranked = false,
  actions,
}: {
  items: SearchItem[];
  ranked?: boolean;
  // Botão no canto de cada pôster, na ordem dos itens.
  actions?: ReactNode[];
}) {
  const t = await getTranslations("Title");
  const d = await getTranslations("Discover");
  return (
    <PosterRail
      labels={{ previous: d("shelf.previous"), next: d("shelf.next") }}
    >
      {items.map((item, index) => (
        <li key={`${item.ref.mediaType}-${item.ref.externalId}`}>
          <PosterCard
            href={titleRefPath(item.ref)}
            posterPath={item.posterPath}
            posterAlt={t("poster", { title: item.title })}
            title={item.title}
            year={ranked ? null : item.releaseDate?.slice(0, 4)}
            overlay={ranked ? <RankNumber position={index + 1} /> : null}
            action={actions?.[index]}
          />
        </li>
      ))}
    </PosterRail>
  );
}

// Número do ranking, grande e em degradê, no canto inferior esquerdo do
// pôster (avança um pouco para fora), sobre um degradê escuro. O `pr-1` cobre o
// que o `tracking-tighter` tira da caixa: o degradê só pinta dentro dela, e sem
// a folga o lado direito dos números sai cortado.
function RankNumber({ position }: { position: number }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end rounded-b-poster bg-linear-to-t from-black/85 via-black/50 to-transparent pt-10 pb-2.5">
      <span
        aria-hidden
        className="-ml-3 pr-1 bg-linear-to-b from-rank-from to-rank-to bg-clip-text text-4xl leading-[0.8] font-extrabold tracking-tighter text-transparent sm:text-6xl"
      >
        {position}
      </span>
      <span className="sr-only">{position}. </span>
    </div>
  );
}

export function ShelfSkeleton() {
  // Uma linha, como a lista: 3 no celular, 4 a partir de `sm` e 6 de `lg`.
  return (
    <div aria-hidden className={POSTER_GRID_CLASS}>
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton
          key={i}
          className={cn(
            "aspect-[2/3] rounded-poster",
            i === 3 && "max-sm:hidden",
            i > 3 && "max-lg:hidden",
          )}
        />
      ))}
    </div>
  );
}
