import { ListGroup } from "@/components/ui/list-group";
import { Skeleton } from "@/components/ui/skeleton";

// Esqueleto de lista agrupada (`ListGroup`): título e apoio por linha.
export function ListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div aria-hidden>
      <ListGroup render={<ul />}>
        {Array.from({ length: rows }, (_, i) => (
          <li
            key={i}
            className="flex min-h-13 flex-col justify-center gap-2 p-4"
          >
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-1/3" />
          </li>
        ))}
      </ListGroup>
    </div>
  );
}
