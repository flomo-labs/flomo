"use client";

import { filterChipClass } from "@/components/catalog/filter-chip";
import { Icon } from "@/components/icon";
import { cn } from "@/lib/utils";

export type ActiveFilterChip = {
  key: string;
  label: string;
  // Nome acessível do botão, por exemplo "Remover filtro Drama".
  removeLabel: string;
};

// Filtros aplicados, um chip por filtro, com "×" para tirar só aquele sem abrir
// o painel (#896). Quebra linha em vez de rolar. A região é `aria-live` educada
// e fica sempre no DOM, para o leitor de tela anunciar a entrada e a saída de
// chips. Serve a qualquer tela com o padrão de filtros.
export function ActiveFilterChips({
  chips,
  onRemove,
  label,
  className,
}: {
  chips: ActiveFilterChip[];
  onRemove: (key: string) => void;
  // Nome da região ("Filtros ativos").
  label: string;
  className?: string;
}) {
  return (
    <ul
      aria-label={label}
      aria-live="polite"
      className={cn("flex flex-wrap items-center gap-2", className)}
    >
      {chips.map((chip) => (
        <li key={chip.key}>
          <button
            type="button"
            aria-label={chip.removeLabel}
            onClick={() => onRemove(chip.key)}
            className={cn(
              "inline-flex items-center gap-1.5 border text-base whitespace-nowrap outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
              filterChipClass(true),
              "pr-3",
            )}
          >
            {chip.label}
            <Icon name="close" className="size-3.5 shrink-0" />
          </button>
        </li>
      ))}
    </ul>
  );
}
