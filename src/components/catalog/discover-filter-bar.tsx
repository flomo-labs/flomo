"use client";

import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { FilterSelect } from "@/components/catalog/filter-select";
import { GenreFilter } from "@/components/catalog/genre-filter";
import { YearFilter } from "@/components/catalog/year-filter";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import {
  DISCOVER_GENRES,
  DISCOVER_MAX_GENRES,
  DISCOVER_MIN_YEAR,
  DISCOVER_RATING_STEPS,
  DISCOVER_SORTS,
  DISCOVER_YEAR_BANDS,
  SHELF_PROVIDERS,
  type DiscoverGenreId,
  type DiscoverRatingStep,
  type DiscoverSort,
  type DiscoverYearBand,
  type ShelfProviderId,
} from "@/contracts/catalog";
import {
  currentYearLimit,
  discoverHref,
  hasAnyFilter,
  parseDiscoverParams,
  type DiscoverState,
} from "@/lib/discover-url";
import type { SearchMedia } from "@/lib/search-url";

export type DiscoverFilterLabels = {
  group: string;
  media: string;
  mediaAria: string;
  mediaAll: string;
  mediaSeries: string;
  mediaMovies: string;
  genre: string;
  genreAria: string;
  provider: string;
  providerAria: string;
  providerAll: string;
  year: string;
  yearAria: string;
  yearAll: string;
  yearExact: string;
  yearBands: Record<DiscoverYearBand, string>;
  rating: string;
  ratingAria: string;
  ratingAll: string;
  ratingSteps: Record<DiscoverRatingStep, string>;
  sort: string;
  sortAria: string;
  sorts: Record<DiscoverSort, string>;
  clear: string;
};

// Barra de filtros do Descobrir: tipo (Tudo, Séries, Filmes, um chip como os
// outros), gênero (até 2),
// serviço, ano (faixa ou exato), nota mínima e ordenação, mais "Limpar" quando
// há algum filtro. O estado vive na URL (`discoverHref`): trocar um filtro
// volta à primeira página; o primeiro filtro (URL limpa) cria uma entrada no
// histórico, os seguintes substituem a atual, para o Voltar sair do Descobrir
// filtrado de uma vez.
export function DiscoverFilterBar({
  state: urlState,
  labels,
}: {
  state: DiscoverState;
  labels: DiscoverFilterLabels;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  // O servidor demora a devolver a página: a escolha aparece na hora (estado
  // otimista) e vale até a navegação terminar, quando a URL assume.
  const [state, setState] = useOptimistic(urlState);

  function go(change: Partial<DiscoverState>) {
    const next = { ...state, ...change, page: 1 };
    const href = discoverHref(next);
    const first = !hasAnyFilter(state);
    startTransition(() => {
      setState(next);
      if (first) router.push(href, { scroll: false });
      else router.replace(href, { scroll: false });
    });
  }

  const filtered = hasAnyFilter(state);

  return (
    <div
      role="group"
      aria-label={labels.group}
      aria-busy={pending}
      className="flex flex-wrap items-center gap-x-3 gap-y-3"
    >
      <FilterSelect
        label={labels.media}
        ariaLabel={labels.mediaAria}
        allLabel={labels.mediaAll}
        options={[
          { value: "series", label: labels.mediaSeries },
          { value: "filmes", label: labels.mediaMovies },
        ]}
        value={state.media === "tudo" ? null : state.media}
        onChange={(media) => go({ media: (media ?? "tudo") as SearchMedia })}
      />
      <GenreFilter
        label={labels.genre}
        ariaLabel={labels.genreAria}
        genres={DISCOVER_GENRES}
        selected={state.genres}
        max={DISCOVER_MAX_GENRES}
        onChange={(genres) => go({ genres: genres as DiscoverGenreId[] })}
      />
      <FilterSelect
        label={labels.provider}
        ariaLabel={labels.providerAria}
        allLabel={labels.providerAll}
        options={SHELF_PROVIDERS.map((p) => ({ value: p.id, label: p.name }))}
        value={state.providerId ?? null}
        onChange={(id) =>
          go({ providerId: (id ?? undefined) as ShelfProviderId | undefined })
        }
      />
      <YearFilter
        label={labels.year}
        ariaLabel={labels.yearAria}
        allLabel={labels.yearAll}
        bands={DISCOVER_YEAR_BANDS.map((b) => ({
          value: b,
          label: labels.yearBands[b],
        }))}
        band={state.yearBand ?? null}
        year={state.year ?? null}
        exactLabel={labels.yearExact}
        minYear={DISCOVER_MIN_YEAR}
        maxYear={currentYearLimit()}
        onChange={({ band, year }) =>
          go({
            yearBand: (band ?? undefined) as DiscoverYearBand | undefined,
            year: year ?? undefined,
          })
        }
      />
      <FilterSelect
        label={labels.rating}
        ariaLabel={labels.ratingAria}
        allLabel={labels.ratingAll}
        options={DISCOVER_RATING_STEPS.map((s) => ({
          value: s,
          label: labels.ratingSteps[s],
        }))}
        value={state.minRating ?? null}
        onChange={(step) =>
          go({
            minRating: (step ?? undefined) as DiscoverRatingStep | undefined,
          })
        }
      />
      <FilterSelect
        label={labels.sort}
        ariaLabel={labels.sortAria}
        allLabel={labels.sorts.votes}
        options={DISCOVER_SORTS.filter((s) => s !== "votes").map((s) => ({
          value: s,
          label: labels.sorts[s],
        }))}
        value={state.sort === "votes" ? null : state.sort}
        onChange={(sort) => go({ sort: (sort ?? "votes") as DiscoverSort })}
      />
      {filtered ? (
        <Button
          variant="ghost"
          className="h-9 gap-1 px-3 pointer-coarse:h-11"
          onClick={() => {
            startTransition(() => {
              setState(parseDiscoverParams({}));
              router.replace("/descobrir", { scroll: false });
            });
          }}
        >
          <Icon name="close" className="size-3.5" />
          {labels.clear}
        </Button>
      ) : null}
    </div>
  );
}
