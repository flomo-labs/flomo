"use client";

import { useState } from "react";
import { filterChipClass } from "@/components/catalog/filter-chip";
import { FilterSelect } from "@/components/catalog/filter-select";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

// Filtro de ano do Descobrir: faixa de anos (Select) ou ano exato (campo
// numérico de 4 dígitos); escolher um limpa o outro. O ano exato vale ao
// digitar o 4º dígito ou ao sair do campo, só se estiver entre `minYear` e
// `maxYear`; apagar o campo tira o filtro.
export function YearFilter({
  label,
  ariaLabel,
  allLabel,
  bands,
  band,
  year,
  exactLabel,
  minYear,
  maxYear,
  onChange,
}: {
  label: string;
  ariaLabel: string;
  allLabel: string;
  bands: readonly { value: string; label: string }[];
  band: string | null;
  year: number | null;
  exactLabel: string;
  minYear: number;
  maxYear: number;
  onChange: (next: { band: string | null; year: number | null }) => void;
}) {
  const [draft, setDraft] = useState(year ? String(year) : "");
  // O texto acompanha a URL (voltar, limpar), sem apagar o que está sendo
  // digitado: só se ajusta quando o ano da URL muda por fora.
  const [seen, setSeen] = useState(year);
  if (seen !== year) {
    setSeen(year);
    setDraft(year ? String(year) : "");
  }

  function commit(text: string) {
    if (text === "") {
      if (year !== null) onChange({ band, year: null });
      return;
    }
    const value = Number(text);
    if (
      /^\d{4}$/.test(text) &&
      value >= minYear &&
      value <= maxYear &&
      value !== year
    ) {
      onChange({ band: null, year: value });
    }
  }

  const invalid =
    draft.length === 4 &&
    !(Number(draft) >= minYear && Number(draft) <= maxYear);

  return (
    <div className="flex items-center gap-2">
      <FilterSelect
        label={label}
        ariaLabel={ariaLabel}
        allLabel={allLabel}
        options={bands}
        value={band}
        onChange={(next) => {
          setDraft("");
          onChange({ band: next, year: null });
        }}
      />
      <Input
        type="text"
        inputMode="numeric"
        maxLength={4}
        autoComplete="off"
        aria-label={exactLabel}
        aria-invalid={invalid || undefined}
        placeholder={exactLabel}
        value={draft}
        onChange={(event) => {
          const text = event.target.value.replace(/\D/g, "");
          setDraft(text);
          if (text.length === 4) commit(text);
        }}
        onBlur={() => commit(draft)}
        onKeyDown={(event) => {
          if (event.key === "Enter") commit(draft);
        }}
        className={cn(
          "w-28 text-sm md:text-sm",
          filterChipClass(year !== null),
        )}
      />
    </div>
  );
}
