import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

// Esqueleto do destaque de Seguintes (`NextUpCard`).
export function NextUpSkeleton() {
  return (
    <div aria-hidden className="md:w-7/12">
      <Card padding="none" className="overflow-hidden">
        <Skeleton className="h-42.5 rounded-none md:h-82.5" />
        <div className="flex flex-col gap-2.5 p-4">
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-control-lg w-full rounded-full" />
        </div>
      </Card>
    </div>
  );
}
