import { Skeleton } from "@/components/ui/skeleton";

// Esqueleto do `PageHeader` com Voltar. Com o título já conhecido, mostra o
// texto; senão (ex.: nome de outra pessoa), um bloco no lugar dele.
export function BackHeaderSkeleton({ title }: { title?: string }) {
  return (
    <div className="flex items-center gap-x-3">
      <Skeleton className="size-touch shrink-0 rounded-full" />
      {title ? (
        <p className="text-page-title">{title}</p>
      ) : (
        <Skeleton className="h-control-sm w-56" />
      )}
    </div>
  );
}
