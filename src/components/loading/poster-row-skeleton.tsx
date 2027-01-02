import { PosterRowGroup } from "@/components/catalog/poster-row-group";
import { Skeleton } from "@/components/ui/skeleton";

// Esqueleto das linhas de título em grupo (fila de Seguintes, Busca): mesmo
// cartão, espaçamento e largura de pôster para o conteúdo não pular.
export function PosterRowSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div aria-hidden>
      <PosterRowGroup>
        {Array.from({ length: count }, (_, i) => (
          <li key={i} className="flex items-center gap-3 p-3">
            <Skeleton className="aspect-[2/3] w-12 shrink-0 rounded-poster" />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3 w-1/3" />
            </div>
            <Skeleton className="size-touch shrink-0 rounded-full" />
          </li>
        ))}
      </PosterRowGroup>
    </div>
  );
}
