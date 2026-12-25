import { cn } from "@/lib/utils";

// Quantos lançamentos o dia tem, no canto do dia. Só visual: o número vai no
// nome acessível do botão.
export function DayCount({
  count,
  selected,
}: {
  count: number;
  selected: boolean;
}) {
  if (count === 0) return null;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-nav-label font-semibold",
        selected
          ? "bg-foreground text-background"
          : "bg-primary text-primary-foreground",
      )}
    >
      {count > 9 ? "9+" : count}
    </span>
  );
}
