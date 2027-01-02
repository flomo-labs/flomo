import { PosterRowSkeleton } from "@/components/loading/poster-row-skeleton";
import { SegmentedSkeleton } from "@/components/loading/segmented-skeleton";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

// Esqueleto de Seguintes: as duas visões, o destaque (`NextUpCard`) e a fila,
// que no computador fica ao lado.
export function NextUpSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-4">
      <SegmentedSkeleton />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] md:gap-6">
        <Card padding="none" className="overflow-hidden">
          <Skeleton className="h-42.5 rounded-none md:h-82.5" />
          <div className="flex flex-col gap-2.5 p-4">
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-1 w-full rounded-full" />
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-control-lg w-full rounded-full" />
          </div>
        </Card>
        <div className="flex flex-col gap-3">
          <Skeleton className="h-6 w-28" />
          <PosterRowSkeleton count={3} />
        </div>
      </div>
    </div>
  );
}
