import { PersonList } from "@/components/follow/person-row";
import { Skeleton } from "@/components/ui/skeleton";

// Esqueleto das listas de seguidores e de seguindo: o mesmo cartão com
// divisórias do `PersonList`, com foto, nome, @handle e botão.
export function PersonListSkeleton({
  count = 6,
  badge = false,
}: {
  count?: number;
  // Terceira linha, do selo "Segue você" (lista de seguidores).
  badge?: boolean;
}) {
  return (
    <PersonList>
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="relative flex items-center gap-3 bg-surface p-3">
          <Skeleton className="size-control-sm shrink-0 rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-24" />
            {badge ? <Skeleton className="h-5 w-20 rounded-full" /> : null}
          </div>
          <Skeleton className="h-control w-24 rounded-full" />
        </li>
      ))}
    </PersonList>
  );
}
