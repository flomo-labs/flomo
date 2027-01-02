import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

// Esqueleto da tela de episódio (#561), com a mesma estrutura da tela: grade
// de duas colunas no desktop (principal + lateral), cabeçalho em cartão com o
// nome embaixo, anterior e próximo só no celular, botão de marcar e média (na
// lateral no desktop), sinopse e a lista da temporada.
export function EpisodeSkeleton() {
  return (
    <div
      aria-hidden
      className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-8"
    >
      <div className="flex min-w-0 flex-col gap-3 lg:gap-6">
        <Card
          padding="none"
          className="flex min-h-64 flex-col justify-end gap-2 p-4 lg:min-h-80 lg:p-6"
        >
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-control-sm w-3/4" />
          <Skeleton className="h-4 w-1/3" />
        </Card>
        <div className="-my-2 flex min-h-touch items-center justify-between lg:hidden">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-24" />
        </div>
        <Skeleton className="h-12 w-full rounded-full lg:hidden" />
        <div className="flex flex-col gap-2 max-lg:mt-3">
          <Skeleton className="h-6 w-24" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
        </div>
      </div>
      <div className="hidden flex-col gap-3 lg:flex">
        <Skeleton className="h-12 w-full rounded-full" />
        <Card className="flex flex-col gap-2">
          <Skeleton className="h-6 w-20" />
          <Skeleton className="h-4 w-1/2" />
        </Card>
        <div className="mt-3 flex flex-col gap-2">
          <Skeleton className="h-6 w-3/4" />
          <Card className="flex flex-col gap-4">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-5 w-full" />
            ))}
          </Card>
        </div>
      </div>
    </div>
  );
}
