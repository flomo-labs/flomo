"use client";

import { FilterButton } from "@/components/catalog/filter-button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type FilterMenuGroup = {
  // Título do grupo; só com mais de um grupo (com um só, fica sem título).
  label?: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly { value: string; label: string }[];
};

// Menu de filtros no padrão único (#897): o gatilho é o `FilterButton` do
// Descobrir (ícone e rótulo, magenta e "Filtros · n" com filtro ativo) e o menu
// traz um grupo de escolha única por critério, com ✓ no item atual. `count` é
// o número de grupos fora do padrão. Usado na Biblioteca própria e na de outra
// pessoa.
export function FilterMenu({
  groups,
  label,
  count = 0,
  iconOnly = false,
  disabled = false,
}: {
  groups: readonly FilterMenuGroup[];
  label: string;
  count?: number;
  iconOnly?: boolean;
  // Quando o filtro não vale para o que está na tela e o lugar não pode sumir.
  disabled?: boolean;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={disabled}
        render={
          <FilterButton label={label} count={count} iconOnly={iconOnly} />
        }
      />
      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="w-64 max-w-[calc(100vw-1rem)] md:w-auto md:min-w-48"
      >
        {groups.map((group, index) => (
          <div key={group.label ?? index}>
            {index > 0 ? <DropdownMenuSeparator /> : null}
            <DropdownMenuGroup>
              {group.label ? (
                <DropdownMenuLabel>{group.label}</DropdownMenuLabel>
              ) : null}
              <DropdownMenuRadioGroup
                aria-label={group.label}
                value={group.value}
                onValueChange={group.onChange}
              >
                {group.options.map((o) => (
                  <DropdownMenuRadioItem key={o.value} value={o.value}>
                    {o.label}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuGroup>
          </div>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
