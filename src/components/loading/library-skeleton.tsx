import { Skeleton } from "@/components/ui/skeleton";
import { PosterGridSkeleton } from "./poster-grid-skeleton";

// Esqueleto do corpo da Biblioteca (própria e de outra pessoa): busca, abas de
// tipo, pílulas de situação e a grade.
export function LibrarySkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <Skeleton className="h-touch w-full" />
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <Skeleton className="h-control-lg w-full rounded-full lg:w-90" />
        <div className="flex gap-2">
          <Skeleton className="h-control-lg w-28 rounded-full" />
          <Skeleton className="h-control-lg w-28 rounded-full" />
          <Skeleton className="h-control-lg w-24 rounded-full" />
        </div>
      </div>
      <PosterGridSkeleton count={6} />
    </div>
  );
}
