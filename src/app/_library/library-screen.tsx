"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { EmptyState } from "@/components/empty-state";
import { FilterMenu } from "@/components/filter-menu";
import { PageHeader } from "@/components/page-header";
import { SegmentedControl } from "@/components/segmented-control";
import { Button } from "@/components/ui/button";
import { GROUP_ORDER } from "@/domain/library/library-groups";
import { cn } from "@/lib/utils";
import { LibraryBatches } from "./library-batches";
import { LibrarySearch } from "./library-search";
import {
  countFor,
  firstStatus,
  LIBRARY_TYPES,
  usesDefaultStatus,
  type LibraryFilterState,
  type LibraryType,
  type LibraryView,
} from "./library-view";
import { StatusPills } from "./status-pills";
import {
  useLibraryContent,
  type InitialLibraryContent,
  type LibrarySource,
} from "./use-library-content";

type Item = { titleId: string; title: string; posterPath: string | null };

type ScreenProps<I> = LibrarySource<I> & {
  filters: LibraryFilterState;
  initial: InitialLibraryContent<I>;
  title: string;
  back?: ReactNode;
  views: readonly LibraryView[];
  // `mixed`: a lista mistura situações e o cartão precisa dizer a sua.
  renderCard: (item: I, mixed: boolean) => ReactNode;
  renderRow: (item: I) => ReactNode;
  // Aviso da lista vazia sem situação escolhida.
  renderEmpty: (filters: LibraryFilterState) => ReactNode;
  // Aviso de biblioteca que deixou de estar visível.
  closed?: ReactNode;
};

// A tela de uma biblioteca (a própria ou a de outra pessoa). Os filtros mudam
// pela API de histórico, sem navegar: o conteúdo anterior fica na tela,
// esmaecido, até o novo chegar. Trocar no menu substitui a entrada do
// histórico; abrir uma seção cria uma, para "voltar" retornar à visão geral.
export function LibraryScreen<I extends Item>(props: ScreenProps<I>) {
  const { filters, initial, href, load, views } = props;
  const t = useTranslations("LibraryPage");
  const library = useLibraryContent(filters, initial, { href, load });
  const { shown } = library;
  const closed = shown.content.kind === "closed";

  function replace(next: Partial<LibraryFilterState>) {
    window.history.replaceState(null, "", href({ ...filters, ...next }));
  }

  const latest = useRef({ filters, href });
  useEffect(() => {
    latest.current = { filters, href };
  });
  const search = useCallback((query: string | undefined) => {
    const current = latest.current;
    window.history.replaceState(
      null,
      "",
      current.href({ ...current.filters, query }),
    );
  }, []);
  const counts = shown.content.kind === "page" ? shown.content.counts : [];
  // Biblioteca sem nada não tem o que procurar nem o que filtrar.
  const nothing =
    shown.content.kind === "page" &&
    countFor(counts, "all") === 0 &&
    shown.content.items.length === 0 &&
    filters.view !== "hidden" &&
    !filters.status &&
    !filters.query;
  // A pílula marcada: a escolhida ou a padrão.
  const selected =
    filters.status ??
    (usesDefaultStatus(filters)
      ? firstStatus(counts, filters.type)
      : undefined);

  // Antes de sair para um título, a posição fica anotada.
  function onClickCapture(event: React.MouseEvent<HTMLDivElement>) {
    const link = (event.target as Element).closest("a[href]");
    if (link && event.currentTarget.contains(link)) library.rememberPosition();
  }

  const typeLabel: Record<LibraryType, string> = {
    all: t("type.all"),
    tv: t("series"),
    movie: t("movies"),
  };

  return (
    <>
      <PageHeader
        back={props.back}
        title={props.title}
        action={
          // Na biblioteca toda vazia não há o que filtrar.
          closed || nothing ? undefined : (
            <FilterMenu
              label={t("filter")}
              count={filters.view !== "grouped" ? 1 : 0}
              groups={[
                {
                  label: t("views"),
                  value: filters.view,
                  onChange: (view) => replace({ view: view as LibraryView }),
                  options: views.map((v) => ({
                    value: v,
                    label: t(`view.${v}`),
                  })),
                },
              ]}
            />
          )
        }
      />
      {closed || nothing ? null : (
        <>
          <LibrarySearch value={filters.query ?? ""} onSearch={search} />
          {/* Tipo e situação à vista (prancha 6): lado a lado no computador. */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="lg:w-90 lg:shrink-0">
              <SegmentedControl<LibraryType>
                fill
                tall
                ariaLabel={t("types")}
                value={filters.type}
                onChange={(type) =>
                  replace({
                    type,
                    // A situação só se mantém se o outro tipo tiver título nela.
                    status:
                      filters.status && countFor(counts, type, filters.status)
                        ? filters.status
                        : undefined,
                  })
                }
                options={LIBRARY_TYPES.map((v) => ({
                  value: v,
                  label: typeLabel[v],
                }))}
              />
            </div>
            {/* Os ocultos não entram nas contagens. */}
            {filters.view === "hidden" ? null : (
              <div className="min-w-0 flex-1">
                <StatusPills
                  ariaLabel={t("statuses")}
                  value={selected}
                  options={GROUP_ORDER.filter(
                    (s) => s === selected || countFor(counts, filters.type, s),
                  ).map((s) => ({
                    status: s,
                    label: t(`group.${s}`),
                    count: countFor(counts, filters.type, s),
                  }))}
                  onChange={(status) => replace({ status })}
                />
              </div>
            )}
          </div>
        </>
      )}
      {library.failed ? (
        <div className="flex flex-col items-start gap-2">
          <p role="alert" className="text-sm text-destructive">
            {t("loadFailed")}
          </p>
          <Button variant="outline" size="sm" onClick={library.retry}>
            {t("retry")}
          </Button>
        </div>
      ) : null}
      <div
        onClickCapture={onClickCapture}
        aria-busy={library.pending || undefined}
        className={cn(
          "flex flex-col gap-4 transition-opacity duration-base ease-standard",
          library.pending && "opacity-50",
        )}
      >
        <Content {...props} shown={shown} library={library} />
      </div>
      <p role="status" className="sr-only">
        {library.pending
          ? t("updating")
          : library.announced > 0
            ? t("loaded", { count: library.announced })
            : shown.filters.query && shown.content.kind === "page"
              ? t("found", { count: shown.content.items.length })
              : ""}
      </p>
    </>
  );
}

function Content<I extends Item>({
  shown,
  library,
  renderCard,
  renderRow,
  renderEmpty,
  closed,
}: ScreenProps<I> & {
  shown: InitialLibraryContent<I>;
  library: ReturnType<typeof useLibraryContent<I>>;
}) {
  const t = useTranslations("LibraryPage");
  const { filters, content } = shown;
  const { view, status, query } = filters;
  // Com situações misturadas, o cartão diz a sua.
  const mixed = view === "hidden" || Boolean(query && !status);
  if (content.kind === "closed") return closed;
  if (content.items.length === 0 && !content.nextCursor) {
    if (query) return <EmptyState title={t("noResults", { query })} />;
    if (status) return <EmptyState title={t("emptyStatus")} />;
    // Só a aba está vazia: o resto da biblioteca tem títulos.
    if (view !== "hidden" && countFor(content.counts, "all") > 0) {
      return <EmptyState title={t("emptyType")} />;
    }
    return renderEmpty(filters);
  }
  return (
    <>
      <LibraryBatches
        view={view}
        items={content.items}
        renderCard={(item) => renderCard(item, mixed)}
        renderRow={renderRow}
        hasMore={content.nextCursor !== null}
        loading={library.loadingMore}
        failed={library.moreFailed}
        onLoadMore={library.loadMore}
      />
    </>
  );
}
