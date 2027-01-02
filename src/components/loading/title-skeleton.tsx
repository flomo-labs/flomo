import { SegmentedSkeleton } from "@/components/loading/segmented-skeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";

// Esqueleto da tela do título, na forma dela: cabeçalho na largura toda
// (pôster 2:3 + texto) e, no desktop, duas colunas: abas e temporadas à
// esquerda, ação principal e notas à direita. No celular, a ação vem antes
// das abas.
export function TitleSkeleton() {
  return (
    <div
      aria-hidden
      className="flex flex-col gap-5 two-col:grid two-col:grid-cols-[minmax(0,1fr)_22rem] two-col:items-start two-col:gap-8"
    >
      <Card
        padding="none"
        className="flex min-h-64 items-end gap-3.5 p-4 lg:min-h-[22rem] lg:gap-6 lg:p-6 two-col:col-span-2"
      >
        <Skeleton className="aspect-[2/3] w-23 shrink-0 rounded-poster lg:w-[170px]" />
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <Skeleton className="h-control-sm w-3/4" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-control-sm w-32 rounded-full" />
        </div>
      </Card>
      <div className="flex gap-2 two-col:order-3">
        <Skeleton className="h-12 flex-1 rounded-full" />
        <Skeleton className="size-12 shrink-0 rounded-full" />
      </div>
      <div className="flex min-w-0 flex-col gap-6 two-col:order-2">
        <SegmentedSkeleton className="two-col:max-w-96" />
        <EpisodesSkeleton />
      </div>
    </div>
  );
}

// Sanfona de temporadas: cabeçalhos fechados (título + barra de progresso) e,
// no primeiro, a lista de episódios aberta. Largura toda, como a tela real.
export function EpisodesSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div aria-hidden className="flex flex-col gap-3">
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
