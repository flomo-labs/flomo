import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

// Esqueleto da tela de episódio (#561): bloco do cabeçalho centralizado, faixa
// da temporada, botão de marcar e sinopse.
export function EpisodeSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-6">
      <Card
        variant="highlight"
        padding="lg"
        className="flex flex-col items-center gap-2 pt-10"
      >
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-control-lg w-40" />
        <Skeleton className="h-4 w-2/3" />
      </Card>
      <Skeleton className="h-2.5 w-full rounded-full" />
      <Skeleton className="h-control-lg w-full rounded-full" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
      </div>
    </div>
  );
}
