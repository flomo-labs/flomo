import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

// Esqueleto da tela de medalhas: as mesmas colunas e cartões.
export function MedalGridSkeleton({ count = 2 }: { count?: number }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
      {Array.from({ length: count }, (_, i) => (
        <Card
          key={i}
          render={<li />}
          className="flex flex-col items-center gap-2"
        >
          <Skeleton className="size-20 rounded-full" />
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-3 w-full" />
        </Card>
      ))}
    </ul>
  );
}
