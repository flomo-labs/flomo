import { Skeleton } from "@/components/ui/skeleton";

// Esqueleto da tela de episódio (#561), com a mesma estrutura da tela: grade
// de duas colunas no desktop (principal + lateral), imagem com o nome embaixo
// à esquerda, faixa da temporada só no celular, botão de marcar (na lateral no
// desktop) e sinopse.
export function EpisodeSkeleton() {
  return (
    <div
      aria-hidden
      className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-8"
    >
      <div className="flex min-w-0 flex-col gap-6">
        <div className="flex min-h-64 flex-col justify-end gap-2 pb-2 lg:min-h-80 lg:p-6">
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-control-sm w-3/4" />
          <Skeleton className="h-4 w-1/3" />
        </div>
        <Skeleton className="h-2.5 w-full rounded-full lg:hidden" />
        <Skeleton className="h-14 w-full rounded-full lg:hidden" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
        </div>
      </div>
      <div className="hidden flex-col gap-2 lg:flex">
        <Skeleton className="h-14 w-full rounded-full" />
        <Skeleton className="h-5 w-3/4" />
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-touch w-full" />
        ))}
      </div>
    </div>
  );
}
