import type { ComponentProps } from "react";
import { filterChipClass } from "@/components/catalog/filter-chip";
import { Icon } from "@/components/icon";
import { cn } from "@/lib/utils";

// Gatilho do padrão de filtros (#894): botão com o ícone `filterOutline` e o
// rótulo. Com filtro ativo fica em magenta e leva a contagem ("Filtros · 2").
// Abaixo de `md` mostra só o ícone (e a contagem), como no esboço do celular;
// o nome acessível é sempre o texto completo. Serve de gatilho (`render`) do
// painel do desktop e da folha do celular.
export function FilterButton({
  label,
  count,
  iconOnly = false,
  textOnly = false,
  className,
  ...props
}: Omit<ComponentProps<"button">, "children"> & {
  label: string;
  count: number;
  // Só o ícone (e a contagem) em qualquer largura, ao lado do título (#1216).
  iconOnly?: boolean;
  // Só o texto em qualquer largura, como os chips ao lado (Descobrir, #1218).
  textOnly?: boolean;
}) {
  const text = count > 0 ? `${label} · ${count}` : label;
  return (
    <button
      type="button"
      aria-label={text}
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 border text-base whitespace-nowrap outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50",
        !textOnly && "max-md:px-3",
        filterChipClass(count > 0),
        iconOnly && "px-3",
        // Só o ícone (celular, sem filtro): círculo exato, largura = altura
        // (40px, 44px no toque), sem depender de padding e borda. `shrink-0` para a linha flex não achatar o botão.
        count === 0 &&
          !textOnly &&
          (iconOnly
            ? "w-control-lg justify-center px-0 pointer-coarse:w-touch"
            : "max-md:w-control-lg max-md:justify-center max-md:px-0 max-md:pointer-coarse:w-touch"),
        className,
      )}
      {...props}
    >
      {textOnly ? (
        <span>{text}</span>
      ) : (
        <>
          <Icon name="filterOutline" className="size-4 shrink-0" />
          {iconOnly ? null : <span className="max-md:hidden">{text}</span>}
        </>
      )}
      {count > 0 && !textOnly ? (
        <span className={cn(!iconOnly && "md:hidden")}>{count}</span>
      ) : null}
    </button>
  );
}
