"use client";

import { filterChipClass } from "@/components/catalog/filter-chip";
import { Icon } from "@/components/icon";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

// Filtro de gênero do Descobrir: menu de caixas de marcação, até `max`
// gêneros ao mesmo tempo (os escolhidos se somam: o título precisa ter todos).
// Com o limite atingido, os demais ficam desabilitados. Só desenha: a escolha
// vive na URL, em quem usa.
export function GenreFilter({
  label,
  ariaLabel,
  genres,
  selected,
  max,
  onChange,
}: {
  label: string;
  ariaLabel: string;
  genres: readonly { id: string; label: string }[];
  selected: readonly string[];
  max: number;
  onChange: (selected: string[]) => void;
}) {
  const names = genres
    .filter((g) => selected.includes(g.id))
    .map((g) => g.label);
  const active = names.length > 0;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={ariaLabel}
        className={cn(
          "inline-flex max-w-full items-center gap-1.5 border text-base whitespace-nowrap outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
          filterChipClass(active),
        )}
      >
        <span className="truncate">{active ? names.join(", ") : label}</span>
        <Icon name="chevronDown" className="size-3.5 shrink-0" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="max-h-[min(18rem,var(--available-height))] w-56 md:max-h-none md:w-[26rem] md:grid-cols-2 md:grid">
        {genres.map((g) => {
          const checked = selected.includes(g.id);
          return (
            <DropdownMenuCheckboxItem
              key={g.id}
              checked={checked}
              disabled={!checked && selected.length >= max}
              closeOnClick={false}
              onCheckedChange={(next) =>
                onChange(
                  next
                    ? [...selected, g.id]
                    : selected.filter((id) => id !== g.id),
                )
              }
            >
              {g.label}
            </DropdownMenuCheckboxItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
