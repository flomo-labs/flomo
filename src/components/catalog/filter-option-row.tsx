import type { ComponentProps, ReactNode } from "react";
import { Icon } from "@/components/icon";
import { cn } from "@/lib/utils";

// Linha de escolha do painel de filtros: o rótulo e, no item escolhido, a
// marca ✓ à direita (padrão da folha de filtros do Mail). `role="radio"` para
// escolha única e `"checkbox"` para várias; o grupo que a contém dá o rótulo.
// Alvo de 44px no toque.
export function FilterOptionRow({
  role,
  selected = false,
  trailing,
  className,
  children,
  ...props
}: Omit<ComponentProps<"button">, "role"> & {
  role: "radio" | "checkbox";
  selected?: boolean;
  // Valor ou seta à direita no lugar da marca (ex.: "Ano exato…").
  trailing?: ReactNode;
}) {
  return (
    <button
      type="button"
      role={role}
      aria-checked={selected}
      className={cn(
        "flex min-h-control w-full items-center justify-between gap-3 px-4 text-left text-sm outline-none transition-colors hover:bg-foreground/6 focus-visible:bg-foreground/6 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset disabled:pointer-events-none disabled:opacity-50 pointer-coarse:min-h-touch",
        selected && "font-medium",
        className,
      )}
      {...props}
    >
      <span className="truncate">{children}</span>
      {trailing ??
        (selected ? (
          <Icon name="check" className="size-4 shrink-0 text-accent-text" />
        ) : null)}
    </button>
  );
}
