import { cn } from "@/lib/utils";

// Furos de película, o motivo visual do Rewatch (cartão de abertura e base dos
// stories). Só enfeite, na cor do texto do tom.
export function FilmHoles({
  count,
  className,
}: {
  count: number;
  className?: string;
}) {
  return (
    <div
      aria-hidden
      className={cn("flex justify-between overflow-hidden", className)}
    >
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          className="h-4 w-3 shrink-0 rounded-[4px] bg-rewatch-foreground/20"
        />
      ))}
    </div>
  );
}
