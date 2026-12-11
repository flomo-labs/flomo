"use client";

import { Icon } from "@/components/icon";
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
import { IconButton } from "@/components/ui/icon-button";

// Mesmo padrão do menu da foto: no celular o item é largo, com alvo de toque.
const ITEM = "max-md:min-h-touch max-md:rounded-none max-md:px-4";

export type FilterMenuGroup = {
  // Título do grupo; só com mais de um grupo (com um só, fica sem título).
  label?: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly { value: string; label: string }[];
};

// Botão circular de filtro (`filterOutline`) que abre um menu de escolha única
// por grupo. `active` põe um ponto no botão: há filtro fora do padrão. Usado
// na Biblioteca própria e na de outra pessoa.
export function FilterMenu({
  groups,
  ariaLabel,
  active = false,
}: {
  groups: readonly FilterMenuGroup[];
  ariaLabel: string;
  active?: boolean;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<IconButton aria-label={ariaLabel} className="relative" />}
      >
        <Icon name="filterOutline" />
        {active ? (
          <span
            aria-hidden
            className="absolute top-0 right-0 size-2.5 rounded-full border-2 border-background bg-primary"
          />
        ) : null}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="w-64 max-w-[calc(100vw-1rem)] max-md:max-h-[min(28rem,var(--available-height))] max-md:p-0 md:w-auto md:min-w-48"
      >
        {groups.map((group, index) => (
          <div key={group.label ?? index}>
            {index > 0 ? <DropdownMenuSeparator /> : null}
            <DropdownMenuGroup>
              {group.label ? (
                <DropdownMenuLabel className="max-md:px-4">
                  {group.label}
                </DropdownMenuLabel>
              ) : null}
              <DropdownMenuRadioGroup
                aria-label={group.label}
                value={group.value}
                onValueChange={group.onChange}
              >
                {group.options.map((o) => (
                  <DropdownMenuRadioItem
                    key={o.value}
                    value={o.value}
                    className={ITEM}
                  >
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
