import { POSTER_GRID_CLASS } from "@/components/catalog/poster-grid";
import { Skeleton } from "@/components/ui/skeleton";

// Esqueleto da grade de pôsteres da Biblioteca e da prévia do perfil (mesmas
// colunas de `library-list`, de `POSTER_GRID_CLASS`).
export function PosterGridSkeleton({ count = 10 }: { count?: number }) {
  return (
    <ul aria-hidden className={POSTER_GRID_CLASS}>
      {Array.from({ length: count }, (_, i) => (
        <li key={i}>
          <Skeleton className="aspect-[2/3] rounded-poster" />
        </li>
      ))}
    </ul>
  );
}
