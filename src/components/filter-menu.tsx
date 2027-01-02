"use client";

import { useState } from "react";
import { FilterButton } from "@/components/catalog/filter-button";
import { FilterOptionRow } from "@/components/catalog/filter-option-row";
import { FilterSection } from "@/components/catalog/filter-section";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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
import { useMediaQuery } from "@/lib/use-media-query";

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
// o número de grupos fora do padrão. No celular as mesmas escolhas abrem numa
// folha com "Concluir", como no Descobrir: o menu suspenso passava da tela.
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
  const phone = useMediaQuery("(max-width: 767px)");
  const [open, setOpen] = useState(false);
  const trigger = (
    <FilterButton label={label} count={count} iconOnly={iconOnly} />
  );

  if (phone) {
    return (
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger disabled={disabled} render={trigger} />
        <DialogContent showCloseButton={false}>
          <DialogHeader showCloseButton={false}>
            <DialogTitle>{label}</DialogTitle>
          </DialogHeader>
          <DialogBody className="flex flex-col gap-4">
            {groups.map((group, index) => (
              <FilterSection
                key={group.label ?? index}
                title={group.label ?? label}
                role="radiogroup"
              >
                {group.options.map((o) => (
                  <FilterOptionRow
                    key={o.value}
                    role="radio"
                    selected={o.value === group.value}
                    onClick={() => group.onChange(o.value)}
                  >
                    {o.label}
                  </FilterOptionRow>
                ))}
              </FilterSection>
            ))}
          </DialogBody>
          <DialogFooter layout="bar">
            <Button onClick={() => setOpen(false)}>Concluir</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger disabled={disabled} render={trigger} />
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
