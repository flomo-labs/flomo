import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

// Esqueleto da tela de episódio (#561), com a mesma estrutura da tela: grade
// de duas colunas no desktop (principal + lista da temporada), cabeçalho
// centralizado no celular e à esquerda/embaixo no desktop, faixa da temporada
// só no celular, botão grande de marcar com as estrelas, sinopse.
export function EpisodeSkeleton() {
  return (
    <div
      aria-hidden
      className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-8"
    >
      <div className="flex min-w-0 flex-col gap-6">
        <Card
          variant="highlight"
          padding="lg"
          className="flex flex-col items-center gap-2 pt-14 lg:h-64 lg:items-start lg:justify-end lg:pt-6"
        >
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-control-sm w-3/4" />
          <Skeleton className="h-4 w-1/3" />
        </Card>
        <Skeleton className="h-2.5 w-full rounded-full lg:hidden" />
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
          <Skeleton className="h-14 w-full rounded-full lg:w-72" />
          <Skeleton className="h-control-lg w-52" />
        </div>
        <div className="flex flex-col gap-2">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
        </div>
      </div>
      <div className="hidden flex-col gap-2 lg:flex">
        <Skeleton className="h-5 w-3/4" />
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-touch w-full" />
        ))}
      </div>
    </div>
  );
}
