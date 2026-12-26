import { LoadingRegion } from "@/components/loading/loading-region";
import { Skeleton } from "@/components/ui/skeleton";

// Espera das telas do Rewatch: o cartão de abertura e dois blocos.
export function RewatchLoading() {
  return (
    <LoadingRegion>
      <div aria-hidden className="flex flex-col gap-4">
        <Skeleton className="size-control rounded-full" />
        <Skeleton className="h-64 w-full rounded-card" />
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-48 rounded-card" />
          <Skeleton className="h-48 rounded-card" />
        </div>
      </div>
    </LoadingRegion>
  );
}
