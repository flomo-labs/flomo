"use client";

import { FilterOptionRow } from "@/components/catalog/filter-option-row";
import { FilterSection } from "@/components/catalog/filter-section";
import { Icon } from "@/components/icon";
import {
  DISCOVER_GENRES,
  DISCOVER_MAX_GENRES,
  DISCOVER_RATING_STEPS,
  DISCOVER_YEAR_BANDS,
  SHELF_PROVIDERS,
  type DiscoverGenreId,
  type DiscoverRatingStep,
  type DiscoverYearBand,
  type ShelfProviderId,
} from "@/contracts/catalog";
import type { DiscoverState } from "@/lib/discover-url";

export type DiscoverFilterPanelLabels = {
  genre: string;
  provider: string;
  providerAll: string;
  year: string;
  yearAll: string;
  yearExactItem: string;
  yearBands: Record<DiscoverYearBand, string>;
  rating: string;
  ratingAll: string;
  ratingSteps: Record<DiscoverRatingStep, string>;
};

// Conteúdo único dos filtros do Descobrir (#894): gênero (caixas, até 2),
// serviço, ano (faixas e "Ano exato…") e nota (escolha única com ✓). Só
// desenha, a escolha vive na URL, em quem usa. A folha do celular e o painel
// do desktop embrulham este mesmo componente.
export function DiscoverFilterPanel({
  state,
  labels,
  onChange,
  onPickExactYear,
  stacked = false,
}: {
  state: DiscoverState;
  labels: DiscoverFilterPanelLabels;
  onChange: (change: Partial<DiscoverState>) => void;
  // "Ano exato…" fecha o container e abre o diálogo curto do ano.
  onPickExactYear: () => void;
  // Coluna estreita (filtros fixados, #895): seções empilhadas, uma coluna.
  stacked?: boolean;
}) {
  const exact = state.year !== undefined;
  const bandChosen = state.yearBand !== undefined;
  return (
    <div
      className={
        stacked
          ? "flex flex-col gap-4"
          : "flex flex-col gap-4 md:grid md:grid-cols-[2fr_1fr_1fr] md:items-start md:gap-x-4"
      }
    >
      <FilterSection title={labels.genre} role="group" columns={!stacked}>
        {DISCOVER_GENRES.map((g) => {
          const checked = state.genres.includes(g.id);
          return (
            <FilterOptionRow
              key={g.id}
              role="checkbox"
              selected={checked}
              disabled={!checked && state.genres.length >= DISCOVER_MAX_GENRES}
              onClick={() =>
                onChange({
                  genres: (checked
                    ? state.genres.filter((id) => id !== g.id)
                    : [...state.genres, g.id]) as DiscoverGenreId[],
                })
              }
            >
              {g.label}
            </FilterOptionRow>
          );
        })}
      </FilterSection>
      <FilterSection title={labels.provider} role="radiogroup">
        <FilterOptionRow
          role="radio"
          selected={state.providerId === undefined}
          onClick={() => onChange({ providerId: undefined })}
        >
          {labels.providerAll}
        </FilterOptionRow>
        {SHELF_PROVIDERS.map((p) => (
          <FilterOptionRow
            key={p.id}
            role="radio"
            selected={state.providerId === p.id}
            onClick={() => onChange({ providerId: p.id as ShelfProviderId })}
          >
            {p.name}
          </FilterOptionRow>
        ))}
      </FilterSection>
      <div className="flex flex-col gap-4">
        <FilterSection title={labels.year} role="radiogroup">
          <FilterOptionRow
            role="radio"
            selected={!bandChosen && !exact}
            onClick={() => onChange({ yearBand: undefined, year: undefined })}
          >
            {labels.yearAll}
          </FilterOptionRow>
          {DISCOVER_YEAR_BANDS.map((b) => (
            <FilterOptionRow
              key={b}
              role="radio"
              selected={state.yearBand === b}
              onClick={() => onChange({ yearBand: b, year: undefined })}
            >
              {labels.yearBands[b]}
            </FilterOptionRow>
          ))}
          <FilterOptionRow
            role="radio"
            selected={exact}
            onClick={onPickExactYear}
            trailing={
              exact ? (
                <span className="flex items-center gap-1.5">
                  {state.year}
                  <Icon name="check" className="size-4 shrink-0" />
                </span>
              ) : (
                <Icon
                  name="chevronForward"
                  className="size-4 shrink-0 text-muted-foreground"
                />
              )
            }
          >
            {labels.yearExactItem}
          </FilterOptionRow>
        </FilterSection>
        <FilterSection title={labels.rating} role="radiogroup">
          <FilterOptionRow
            role="radio"
            selected={state.minRating === undefined}
            onClick={() => onChange({ minRating: undefined })}
          >
            {labels.ratingAll}
          </FilterOptionRow>
          {DISCOVER_RATING_STEPS.map((s) => (
            <FilterOptionRow
              key={s}
              role="radio"
              selected={state.minRating === s}
              onClick={() => onChange({ minRating: s })}
            >
              {labels.ratingSteps[s]}
            </FilterOptionRow>
          ))}
        </FilterSection>
      </div>
    </div>
  );
}
