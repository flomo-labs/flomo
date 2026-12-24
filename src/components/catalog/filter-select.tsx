"use client";

import { filterChipClass } from "@/components/catalog/filter-chip";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";

// Valor do item "Todos" (sem filtro); os outros usam o valor da opção.
const ALL = "__todos__";

// Filtro de lista fixa que fica à vista na barra do Descobrir (Tipo e Ordenar):
// `Select` em pílula. Sem valor mostra o nome do filtro ("Tipo"); com valor, o nome da
// opção escolhida, em magenta. `value` null = sem filtro. Só desenha: a escolha
// vive na URL, em quem usa.
export function FilterSelect({
  label,
  ariaLabel,
  allLabel,
  options,
  value,
  onChange,
}: {
  label: string;
  ariaLabel: string;
  // Texto do item que limpa o filtro.
  allLabel: string;
  options: readonly { value: string; label: string }[];
  value: string | null;
  onChange: (value: string | null) => void;
}) {
  const selected = options.find((o) => o.value === value);
  return (
    <Select
      value={selected ? selected.value : ALL}
      items={[{ value: ALL, label: allLabel }, ...options]}
      onValueChange={(next) => next && onChange(next === ALL ? null : next)}
    >
      <SelectTrigger
        aria-label={ariaLabel}
        className={filterChipClass(Boolean(selected))}
      >
        <span>{selected ? selected.label : label}</span>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{allLabel}</SelectItem>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
