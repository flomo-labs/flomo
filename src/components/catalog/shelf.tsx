import { getTranslations } from "next-intl/server";
import { POSTER_GRID_CLASS } from "@/components/catalog/poster-grid";
import { PosterCard } from "@/components/catalog/poster-card";
import { Skeleton } from "@/components/ui/skeleton";
import type { SearchItem } from "@/domain/catalog/types";
import { titleRefPath } from "@/lib/title-paths";

// Prateleira de pôsteres do Descobrir: cada item abre a página do título.
// `ranked` mostra a posição (Top 10) no canto do pôster.
export async function Shelf({
  items,
  ranked = false,
}: {
  items: SearchItem[];
  ranked?: boolean;
}) {
  const t = await getTranslations("Title");
  return (
    <ol className={POSTER_GRID_CLASS}>
      {items.map((item, index) => (
        <li key={`${item.ref.mediaType}-${item.ref.externalId}`}>
          <PosterCard
            href={titleRefPath(item.ref)}
            posterPath={item.posterPath}
            posterAlt={t("poster", { title: item.title })}
            title={item.title}
            year={ranked ? null : item.releaseDate?.slice(0, 4)}
            overlay={ranked ? <RankNumber position={index + 1} /> : null}
          />
        </li>
      ))}
    </ol>
  );
}

// Número do ranking, grande e em degradê, no canto inferior esquerdo do
// pôster (avança um pouco para fora), sobre um degradê escuro.
function RankNumber({ position }: { position: number }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end rounded-b-poster bg-linear-to-t from-black/85 via-black/50 to-transparent pt-10 pb-2.5">
      <span
        aria-hidden
        className="-ml-3 bg-linear-to-b from-rank-from to-rank-to bg-clip-text text-4xl leading-[0.8] font-extrabold tracking-tighter text-transparent sm:text-6xl"
      >
        {position}
      </span>
      <span className="sr-only">{position}. </span>
    </div>
  );
}

export function ShelfSkeleton() {
  return (
    <div aria-hidden className={POSTER_GRID_CLASS}>
      {Array.from({ length: 12 }, (_, i) => (
        <Skeleton key={i} className="aspect-[2/3] rounded-poster" />
      ))}
    </div>
  );
}
