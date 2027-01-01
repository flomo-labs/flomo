import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";

// Esqueleto da tela do título: cabeçalho em cartão (pôster 2:3 + texto), ação principal, sinopse e faixa
// de temporadas com a lista de episódios.
export function TitleSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-8">
      <div className="flex min-h-64 items-end gap-3.5 pb-2 lg:min-h-[22rem] lg:gap-6 lg:p-6">
        <Skeleton className="aspect-[2/3] w-[90px] shrink-0 rounded-poster lg:w-[170px]" />
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <Skeleton className="h-control-sm w-3/4" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-control-sm w-32 rounded-full" />
        </div>
      </div>
      <Skeleton className="h-14 w-full rounded-full sm:w-72" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
      </div>
      <EpisodesSkeleton />
    </div>
  );
}

// Sanfona de temporadas: cabeçalhos fechados (título + barra de progresso) e,
// no primeiro, a lista de episódios aberta. Largura toda, como a tela real.
export function EpisodesSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div aria-hidden className="flex flex-col gap-3">
      <Skeleton className="h-6 w-32" />
      <div className="flex flex-col gap-2">
        <Card className="flex flex-col gap-3">
          <SeasonHeaderSkeleton />
          <EpisodeListSkeleton count={count} />
        </Card>
        <Card>
          <SeasonHeaderSkeleton />
        </Card>
        <Card>
          <SeasonHeaderSkeleton />
        </Card>
      </div>
    </div>
  );
}

function SeasonHeaderSkeleton() {
  return (
    <div className="flex items-center gap-3">
      <Skeleton className="size-4 rounded-sm" />
      <div className="flex flex-1 flex-col gap-2">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-3 w-40" />
      </div>
      <Skeleton className="h-control-sm w-24 rounded-full" />
    </div>
  );
}

// Só as linhas de episódio (a faixa de temporadas já está na tela).
export function EpisodeListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <ul aria-hidden className="flex flex-col divide-y divide-border">
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="flex flex-col gap-2 py-4 first:pt-1 last:pb-1">
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-3 w-24" />
        </li>
      ))}
    </ul>
  );
}
