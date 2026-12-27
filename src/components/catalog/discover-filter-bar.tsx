"use client";

import { useRouter } from "next/navigation";
import {
  useEffect,
  useOptimistic,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import {
  ActiveFilterChips,
  type ActiveFilterChip,
} from "@/components/catalog/active-filter-chips";
import { useDiscoverCount } from "@/components/catalog/discover-result-count";
import {
  ResultCount,
  type ResultCountLabels,
} from "@/components/catalog/result-count";
import {
  DiscoverFilterPanel,
  type DiscoverFilterPanelLabels,
} from "@/components/catalog/discover-filter-panel";
import { FilterButton } from "@/components/catalog/filter-button";
import { FilterOptionRow } from "@/components/catalog/filter-option-row";
import { FilterSelect } from "@/components/catalog/filter-select";
import { FilterToggleChip } from "@/components/catalog/filter-toggle-chip";
import { YearExactDialog } from "@/components/catalog/year-exact-dialog";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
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
  DISCOVER_GENRES,
  DISCOVER_MIN_YEAR,
  DISCOVER_SORTS,
  SHELF_PROVIDERS,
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
  hideSeen: string;
  count: ResultCountLabels;
  active: {
    // Nome da região dos chips ("Filtros ativos").
    group: string;
    // "Remover filtro {name}".
    remove: string;
  };
  yearExact: {
    title: string;
    description: string;
    field: string;
    invalid: string;
    confirm: string;
  };
  pin: {
    pin: string;
    unpin: string;
    aside: string;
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
  pinned: pinnedInitial = false,
  onPinnedChange,
  canHideSeen = false,
  children,
}: {
  state: DiscoverState;
  labels: DiscoverFilterLabels;
  // Filtros fixados como coluna à esquerda do conteúdo (só de `xl` para cima,
  // #895). Vem do cookie, lido no servidor, para a página já abrir certa.
  pinned?: boolean;
  // Guarda a escolha (ação de servidor que grava o cookie).
  onPinnedChange?: (pinned: boolean) => void | Promise<void>;
  // Grade ou prateleiras: ficam ao lado da coluna fixada.
  children?: ReactNode;
  // "Ocultar o que já vi" (#418): só para quem entrou na conta.
  canHideSeen?: boolean;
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
  const [pinned, setPinned] = useState(pinnedInitial);
  const rootRef = useRef<HTMLDivElement>(null);
  const asideRef = useRef<HTMLElement>(null);
  // Para onde o foco vai depois de fixar ou desafixar.
  const focusAfterPin = useRef<"aside" | "trigger" | null>(null);

  useEffect(() => {
    const target = focusAfterPin.current;
    if (!target) return;
    focusAfterPin.current = null;
    if (target === "aside") asideRef.current?.focus();
    else
      rootRef.current
        ?.querySelector<HTMLElement>("[data-filter-trigger]")
        ?.focus();
  }, [pinned]);

  function togglePinned() {
    const next = !pinned;
    setPanelOpen(false);
    focusAfterPin.current = next ? "aside" : "trigger";
    setPinned(next);
    void onPinnedChange?.(next);
  }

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

  const countTotal = useDiscoverCount();
  const chips: ActiveFilterChip[] = [
    ...state.genres.map((id) => ({
      key: `genre:${id}`,
      label: DISCOVER_GENRES.find((g) => g.id === id)?.label ?? String(id),
    })),
    ...(state.providerId !== undefined
      ? [
          {
            key: "provider",
            label:
              SHELF_PROVIDERS.find((p) => p.id === state.providerId)?.name ??
              String(state.providerId),
          },
        ]
      : []),
    ...(state.year !== undefined
      ? [{ key: "year", label: String(state.year) }]
      : state.yearBand !== undefined
        ? [{ key: "year", label: labels.yearBands[state.yearBand] }]
        : []),
    ...(state.minRating !== undefined
      ? [{ key: "rating", label: labels.ratingSteps[state.minRating] }]
      : []),
  ].map((c) => ({
    ...c,
    removeLabel: labels.active.remove.replace("{name}", c.label),
  }));

  function removeChip(key: string) {
    if (key.startsWith("genre:")) {
      go({ genres: state.genres.filter((id) => `genre:${id}` !== key) });
    } else if (key === "provider") go({ providerId: undefined });
    else if (key === "year") go({ yearBand: undefined, year: undefined });
    else if (key === "rating") go({ minRating: undefined });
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
  const trigger = (
    <FilterButton
      label={sheet.open}
      count={count}
      data-filter-trigger=""
      className={pinned ? "xl:hidden" : undefined}
    />
  );

  const clearButton =
    count > 0 ? (
      <Button
        variant="outline"
        size="sm"
        className="rounded-full px-4 text-sm"
        onClick={clearPanel}
      >
        {labels.clear}
      </Button>
    ) : null;

  const bar = (
    <div
      role="group"
      aria-label={labels.group}
      aria-busy={pending}
      className="flex flex-wrap items-center gap-x-3 gap-y-3"
    >
      <ResultCount
        count={countTotal}
        labels={labels.count}
        className="mr-auto"
      />
      <div className="ml-auto flex flex-wrap items-center justify-end gap-3">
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
          onChange={(media) =>
            go({ media: (media ?? "tudo") as DiscoverMedia })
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
        {canHideSeen ? (
          <FilterToggleChip
            label={labels.hideSeen}
            pressed={state.hideSeen}
            onPressedChange={(hideSeen) => go({ hideSeen })}
          />
        ) : null}
        {desktop ? (
          <Popover open={panelOpen} onOpenChange={setPanelOpen}>
            <PopoverTrigger render={trigger} />
            <PopoverContent
              align="end"
              aria-label={sheet.title}
              className="w-[min(46rem,calc(100vw-1rem))] overflow-hidden p-1.5"
            >
              <div className="max-h-[min(36rem,calc(var(--available-height)-0.75rem))] overflow-y-auto p-1.5 [scrollbar-color:var(--border)_transparent] [scrollbar-width:thin]">
                <div className="mb-2 flex items-center justify-end gap-2">
                  {clearButton}
                  <IconButton
                    size="sm"
                    aria-label={labels.pin.pin}
                    aria-pressed={false}
                    className="max-xl:hidden"
                    onClick={togglePinned}
                  >
                    <Icon name="pin" />
                  </IconButton>
                </div>
                {panel}
              </div>
            </PopoverContent>
          </Popover>
        ) : (
          <Dialog open={panelOpen} onOpenChange={setPanelOpen}>
            <DialogTrigger render={trigger} />
            <DialogContent showCloseButton={false}>
              <DialogHeader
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
              <DialogBody>
                {panel}
                {canHideSeen ? (
                  <FilterOptionRow
                    role="checkbox"
                    selected={state.hideSeen}
                    className="mt-4"
                    onClick={() => go({ hideSeen: !state.hideSeen })}
                  >
                    {labels.hideSeen}
                  </FilterOptionRow>
                ) : null}
              </DialogBody>
            </DialogContent>
          </Dialog>
        )}
      </div>
    </div>
  );

  return (
    <div ref={rootRef} className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        {bar}
        <div className="flex flex-wrap items-center gap-2">
          <ActiveFilterChips
            chips={chips}
            onRemove={removeChip}
            label={labels.active.group}
          />
          {filtered ? (
            <Button
              variant="outline"
              className="gap-1 px-3 max-md:hidden"
              onClick={clearAll}
            >
              <Icon name="close" className="size-3.5" />
              {labels.clear}
            </Button>
          ) : null}
        </div>
      </div>
      <div className="flex items-start gap-6">
        {pinned ? (
          <aside
            ref={asideRef}
            aria-label={labels.pin.aside}
            tabIndex={-1}
            className="sticky top-24 hidden max-h-[calc(100dvh-7rem)] w-64 shrink-0 overflow-y-auto rounded-card bg-surface p-2 outline-none [scrollbar-color:var(--border)_transparent] [scrollbar-width:thin] focus-visible:ring-3 focus-visible:ring-ring/50 xl:block"
          >
            <div className="mb-2 flex items-center justify-between gap-2 px-1">
              <h2 className="text-base font-semibold">{sheet.title}</h2>
              <div className="flex items-center gap-2">
                {clearButton}
                <IconButton
                  size="sm"
                  aria-label={labels.pin.unpin}
                  aria-pressed
                  onClick={togglePinned}
                >
                  <Icon name="pin" filled />
                </IconButton>
              </div>
            </div>
            <DiscoverFilterPanel
              state={state}
              labels={labels}
              onChange={go}
              onPickExactYear={() => setYearOpen(true)}
              stacked
            />
          </aside>
        ) : null}
        <div
          data-pinned={pinned}
          className="min-w-0 flex-1 xl:data-[pinned=true]:[&_ol.grid]:grid-cols-5"
        >
          {children}
        </div>
      </div>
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
