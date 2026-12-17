"use client";

import { useRouter } from "next/navigation";
import { useOptimistic, useState, useTransition } from "react";
import {
  DiscoverFilterPanel,
  type DiscoverFilterPanelLabels,
} from "@/components/catalog/discover-filter-panel";
import { FilterButton } from "@/components/catalog/filter-button";
import { FilterSelect } from "@/components/catalog/filter-select";
import { YearExactDialog } from "@/components/catalog/year-exact-dialog";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { IconButton } from "@/components/ui/icon-button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  DISCOVER_MIN_YEAR,
  DISCOVER_SORTS,
  type DiscoverSort,
} from "@/contracts/catalog";
import {
  discoverHref,
  type DiscoverMedia,
  hasAnyFilter,
  parseDiscoverParams,
  type DiscoverState,
} from "@/lib/discover-url";
import { useMediaQuery } from "@/lib/use-media-query";

export type DiscoverFilterLabels = DiscoverFilterPanelLabels & {
  group: string;
  media: string;
  mediaAria: string;
  mediaAll: string;
  mediaSeries: string;
  mediaMovies: string;
  mediaNovelas: string;
  mediaAnimes: string;
  sort: string;
  sortAria: string;
  sorts: Record<DiscoverSort, string>;
  clear: string;
  yearExact: {
    title: string;
    description: string;
    field: string;
    invalid: string;
    confirm: string;
  };
  sheet: {
    open: string;
    title: string;
    description: string;
    // Rótulo do ✓ que fecha a folha.
    confirm: string;
  };
};

// Filtros ativos no painel (gênero, serviço, ano e nota, um cada). Tipo e
// ordenação ficam na barra, à vista, e não entram na contagem.
export function activePanelFilters(state: DiscoverState): number {
  return [
    state.genres.length > 0,
    state.providerId !== undefined,
    state.yearBand !== undefined || state.year !== undefined,
    state.minRating !== undefined,
  ].filter(Boolean).length;
}

// Barra de filtros do Descobrir: Tipo e Ordenar (chip e menu, o que mais se
// troca) e o botão "Filtros", que abre o mesmo conteúdo (`DiscoverFilterPanel`)
// num painel ancorado de `md` para cima e numa folha com ✓ abaixo disso. O
// estado vive na URL (`discoverHref`) e vale na hora: trocar um filtro volta à
// primeira página; o primeiro filtro (URL limpa) cria uma entrada no histórico,
// os seguintes substituem a atual, para o Voltar sair do Descobrir filtrado de
// uma vez.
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
  const desktop = useMediaQuery("(min-width: 768px)");
  const [panelOpen, setPanelOpen] = useState(false);
  const [yearOpen, setYearOpen] = useState(false);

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

  function clearAll() {
    startTransition(() => {
      setState(parseDiscoverParams({}));
      router.replace("/descobrir", { scroll: false });
    });
  }

  // "Limpar" do painel tira só o que está nele: Tipo e Ordenar seguem à vista.
  function clearPanel() {
    go({
      genres: [],
      providerId: undefined,
      yearBand: undefined,
      year: undefined,
      minRating: undefined,
    });
  }

  const filtered = hasAnyFilter(state);
  const count = activePanelFilters(state);
  const sheet = labels.sheet;

  const panel = (
    <DiscoverFilterPanel
      state={state}
      labels={labels}
      onChange={go}
      onPickExactYear={() => {
        setPanelOpen(false);
        setYearOpen(true);
      }}
    />
  );
  const trigger = <FilterButton label={sheet.open} count={count} />;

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
      {desktop ? (
        <Popover open={panelOpen} onOpenChange={setPanelOpen}>
          <PopoverTrigger render={trigger} />
          <PopoverContent
            align="start"
            aria-label={sheet.title}
            className="w-[min(46rem,calc(100vw-1rem))] overflow-hidden p-1.5"
          >
            <div className="max-h-[min(36rem,calc(var(--available-height)-0.75rem))] overflow-y-auto p-1.5 [scrollbar-color:var(--border)_transparent] [scrollbar-width:thin]">
              {count > 0 ? (
                <div className="mb-2 flex justify-end">
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-full px-4 text-sm"
                    onClick={clearPanel}
                  >
                    {labels.clear}
                  </Button>
                </div>
              ) : null}
              {panel}
            </div>
          </PopoverContent>
        </Popover>
      ) : (
        <Dialog open={panelOpen} onOpenChange={setPanelOpen}>
          <DialogTrigger render={trigger} />
          <DialogContent showCloseButton={false}>
            <DialogHeader
              className="sticky z-sticky -mx-4 bg-popover px-4 pb-2 max-sm:-top-6 max-sm:-mt-6 max-sm:pt-6 sm:-top-4 sm:-mt-4 sm:pt-4"
              showCloseButton={false}
              actions={
                <>
                  {count > 0 ? (
                    <Button
                      variant="outline"
                      size="sm"
                      className="rounded-full px-4 text-sm"
                      onClick={clearPanel}
                    >
                      {labels.clear}
                    </Button>
                  ) : null}
                  <IconButton
                    size="sm"
                    aria-label={sheet.confirm}
                    className="bg-primary text-primary-foreground hover:bg-primary/80"
                    onClick={() => setPanelOpen(false)}
                  >
                    <Icon name="check" />
                  </IconButton>
                </>
              }
            >
              <DialogTitle>{sheet.title}</DialogTitle>
              <DialogDescription className="sr-only">
                {sheet.description}
              </DialogDescription>
            </DialogHeader>
            {panel}
          </DialogContent>
        </Dialog>
      )}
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
      <YearExactDialog
        open={yearOpen}
        onOpenChange={setYearOpen}
        year={state.year ?? null}
        minYear={DISCOVER_MIN_YEAR}
        maxYear={maxYear}
        title={labels.yearExact.title}
        description={labels.yearExact.description}
        fieldLabel={labels.yearExact.field}
        invalidLabel={labels.yearExact.invalid}
        confirmLabel={labels.yearExact.confirm}
        onChange={(year) =>
          go({ yearBand: undefined, year: year ?? undefined })
        }
      />
    </div>
  );
}
