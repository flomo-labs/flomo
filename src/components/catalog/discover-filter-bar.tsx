"use client";

import { useRouter } from "next/navigation";
import {
  Fragment,
  useOptimistic,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { useDiscoverCount } from "@/components/catalog/discover-result-count";
import { filterChipClass } from "@/components/catalog/filter-chip";
import { FilterSelect } from "@/components/catalog/filter-select";
import { GenreFilter } from "@/components/catalog/genre-filter";
import { YearFilter } from "@/components/catalog/year-filter";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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
  discoverHref,
  type DiscoverMedia,
  hasAnyFilter,
  parseDiscoverParams,
  type DiscoverState,
} from "@/lib/discover-url";
import { cn } from "@/lib/utils";

export type DiscoverFilterLabels = {
  group: string;
  media: string;
  mediaAria: string;
  mediaAll: string;
  mediaSeries: string;
  mediaMovies: string;
  mediaNovelas: string;
  mediaAnimes: string;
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
  sheet: {
    open: string;
    title: string;
    description: string;
    // "Ver {count} resultados" / "Ver resultados" (sem total ainda).
    apply: string;
    applyCount: string;
    applyOne: string;
  };
};

// Filtros ativos além do tipo (o tipo fica sempre à vista, fora da folha):
// gênero, serviço, ano, nota e ordenação fora do padrão contam um cada.
export function activeSheetFilters(state: DiscoverState): number {
  return [
    state.genres.length > 0,
    state.providerId !== undefined,
    state.yearBand !== undefined || state.year !== undefined,
    state.minRating !== undefined,
    state.sort !== "votes",
  ].filter(Boolean).length;
}

// Barra de filtros do Descobrir (celular: tipo e "Filtros · n", que abre a folha com o resto): tipo (Tudo, Séries, Filmes, Novelas, Animes, um chip como os
// outros), gênero (até 2),
// serviço, ano (faixa ou exato), nota mínima e ordenação, mais "Limpar" quando
// há algum filtro. O estado vive na URL (`discoverHref`): trocar um filtro
// volta à primeira página; o primeiro filtro (URL limpa) cria uma entrada no
// histórico, os seguintes substituem a atual, para o Voltar sair do Descobrir
// filtrado de uma vez.
export function DiscoverFilterBar({
  state: urlState,
  labels,
  maxYear,
}: {
  state: DiscoverState;
  labels: DiscoverFilterLabels;
  // Limite do ano exato, calculado no servidor: ler o relógio aqui, na
  // renderização do componente de cliente, dispara o aviso do Next sobre
  // `new Date()` na pré-renderização.
  maxYear: number;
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
  const sheetCount = activeSheetFilters(state);
  const [sheetOpen, setSheetOpen] = useState(false);
  const total = useDiscoverCount();

  function clearAll() {
    startTransition(() => {
      setState(parseDiscoverParams({}));
      router.replace("/descobrir", { scroll: false });
    });
  }

  // Os filtros além do tipo: uma linha de chips no desktop, a folha no celular.
  // Os mesmos controles nos dois (a folha só os empilha com um título cada).
  const refinements: { key: string; title: string; node: ReactNode }[] = [
    {
      key: "genre",
      title: labels.genre,
      node: (
        <GenreFilter
          label={labels.genre}
          ariaLabel={labels.genreAria}
          genres={DISCOVER_GENRES}
          selected={state.genres}
          max={DISCOVER_MAX_GENRES}
          onChange={(genres) => go({ genres: genres as DiscoverGenreId[] })}
        />
      ),
    },
    {
      key: "provider",
      title: labels.provider,
      node: (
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
      ),
    },
    {
      key: "year",
      title: labels.year,
      node: (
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
          maxYear={maxYear}
          onChange={({ band, year }) =>
            go({
              yearBand: (band ?? undefined) as DiscoverYearBand | undefined,
              year: year ?? undefined,
            })
          }
        />
      ),
    },
    {
      key: "rating",
      title: labels.rating,
      node: (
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
      ),
    },
    {
      key: "sort",
      title: labels.sort,
      node: (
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
      ),
    },
  ];

  const sheet = labels.sheet;
  const applyLabel =
    total === null || pending
      ? sheet.apply
      : total === 1
        ? sheet.applyOne
        : sheet.applyCount.replace("{count}", total.toLocaleString("pt-BR"));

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
          { value: "novelas", label: labels.mediaNovelas },
          { value: "animes", label: labels.mediaAnimes },
        ]}
        value={state.media === "tudo" ? null : state.media}
        onChange={(media) => go({ media: (media ?? "tudo") as DiscoverMedia })}
      />
      <div className="hidden md:contents">
        {refinements.map((r) => (
          <Fragment key={r.key}>{r.node}</Fragment>
        ))}
      </div>
      {filtered ? (
        <Button
          variant="ghost"
          className="gap-1 px-3 max-md:hidden"
          onClick={clearAll}
        >
          <Icon name="close" className="size-3.5" />
          {labels.clear}
        </Button>
      ) : null}
      <Dialog open={sheetOpen} onOpenChange={setSheetOpen}>
        <DialogTrigger
          className={cn(
            "inline-flex items-center gap-1 border text-base whitespace-nowrap outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:hidden",
            filterChipClass(sheetCount > 0),
          )}
        >
          {sheetCount > 0 ? `${sheet.open} · ${sheetCount}` : sheet.open}
        </DialogTrigger>
        <DialogContent className="md:hidden">
          <DialogHeader
            actions={
              filtered ? (
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-full px-4 text-sm"
                  onClick={clearAll}
                >
                  {labels.clear}
                </Button>
              ) : null
            }
          >
            <DialogTitle>{sheet.title}</DialogTitle>
            <DialogDescription className="sr-only">
              {sheet.description}
            </DialogDescription>
          </DialogHeader>
          {refinements.map((r) => (
            <div key={r.key} className="flex flex-col items-start gap-2">
              <span className="text-xs font-medium text-muted-foreground">
                {r.title}
              </span>
              {r.node}
            </div>
          ))}
          <DialogFooter className="sticky bottom-0 z-sticky mt-2 bg-popover">
            <Button
              size="lg"
              className="w-full"
              onClick={() => setSheetOpen(false)}
            >
              {applyLabel}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
