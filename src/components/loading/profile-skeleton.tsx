import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PosterGridSkeleton } from "./poster-grid-skeleton";

// Esqueleto do perfil: cartão com foto, nome, @handle, contagens e bio, a
// linha de números, a de medalhas e a prévia da biblioteca.
export function ProfileSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-8">
      <Card padding="lg" className="flex flex-col gap-3 md:p-6">
        <div className="flex items-start gap-4 md:gap-6">
          <Skeleton className="size-28 shrink-0 rounded-full md:size-24 lg:size-32" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton className="h-7 w-2/3 max-w-56" />
            <Skeleton className="h-5 w-28" />
            <Skeleton className="h-5 w-full max-w-64" />
          </div>
        </div>
        <Skeleton className="h-5 w-full max-w-md" />
      </Card>
      {/* No celular os números rolam para o lado, como na tela. */}
      <div className="-mx-4 flex gap-3 overflow-hidden px-4 md:mx-0 md:grid md:grid-cols-6 md:px-0">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton
            key={i}
            className="h-[4.5rem] w-32 shrink-0 rounded-card md:w-auto"
          />
        ))}
      </div>
      <Skeleton className="h-14 rounded-card" />
      <PosterGridSkeleton count={6} />
    </div>
  );
}
