import { Skeleton } from "@/components/ui/skeleton";
import { PosterGridSkeleton } from "./poster-grid-skeleton";

// Esqueleto do corpo da Biblioteca (própria e de outra pessoa): busca, título
// da seção, nome da situação e a grade.
export function LibrarySkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <Skeleton className="h-touch w-full" />
      <div className="flex flex-col gap-4">
        <Skeleton className="h-7 w-24" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-5 w-32" />
          <PosterGridSkeleton count={6} />
        </div>
      </div>
    </div>
  );
}
