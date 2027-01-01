"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { EmptyState } from "@/components/empty-state";
import { FilterMenu } from "@/components/filter-menu";
import { PageHeader } from "@/components/page-header";
import { SectionHeader } from "@/components/section-header";
import { Button } from "@/components/ui/button";
import { LIBRARY_STATUSES } from "@/domain/library/values";
import { cn } from "@/lib/utils";
import { LibraryBatches } from "./library-batches";
import { LibraryOverview } from "./library-overview";
import { LibrarySearch } from "./library-search";
import {
  LIBRARY_TYPES,
  type LibraryFilterState,
  type LibraryType,
  type LibraryView,
} from "./library-view";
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
  // O link é desta mesma tela (troca de filtro, sem navegar).
  ownsHref: (href: string) => boolean;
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
  const { filters, initial, href, load, views, ownsHref } = props;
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
  // Biblioteca sem nada não tem o que procurar.
  const nothing =
    shown.content.kind === "overview" &&
    shown.content.groups.length === 0 &&
    !filters.query;

  // Os títulos de seção são links de verdade; o clique simples vira troca de
  // filtro aqui, na fase de captura, antes de o `Link` do Next navegar. Com
  // Ctrl/Cmd, botão do meio ou nova aba, o link segue o caminho normal.
  function onClickCapture(event: React.MouseEvent<HTMLDivElement>) {
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    const link = (event.target as Element).closest("a[href]");
    if (!link || !event.currentTarget.contains(link)) return;
    const to = link.getAttribute("href")!;
    if (ownsHref(to)) {
      event.preventDefault();
      window.history.pushState(null, "", to);
      window.scrollTo(0, 0);
      return;
    }
    library.rememberPosition();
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
          closed ||
          (nothing && filters.type === "all" && !filters.status) ? undefined : (
            <FilterMenu
              label={t("filter")}
              count={
                (filters.view !== "grouped" ? 1 : 0) +
                (filters.type !== "all" ? 1 : 0) +
                (filters.status ? 1 : 0)
              }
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
                {
                  label: t("types"),
                  value: filters.type,
                  onChange: (type) => replace({ type: type as LibraryType }),
                  options: LIBRARY_TYPES.map((v) => ({
                    value: v,
                    label: typeLabel[v],
                  })),
                },
                {
                  label: t("statuses"),
                  value: filters.status ?? "",
                  onChange: (status) =>
                    replace({
                      status: LIBRARY_STATUSES.find((s) => s === status),
                    }),
                  options: [
                    { value: "", label: t("allStatuses") },
                    ...LIBRARY_STATUSES.map((s) => ({
                      value: s,
                      label: t(`status.${s}`),
                    })),
                  ],
                },
              ]}
            />
          )
        }
      />
      {closed || nothing ? null : (
        <LibrarySearch value={filters.query ?? ""} onSearch={search} />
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
  href,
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
  const { type, view, status, query } = filters;
  // Com situações misturadas, o cartão diz a sua.
  const mixed = view === "hidden" || Boolean(query && !status);
  if (content.kind === "closed") return closed;
  const empty =
    content.kind === "overview"
      ? content.groups.length === 0
      : content.items.length === 0 && !content.nextCursor;
  if (empty) {
    if (query) return <EmptyState title={t("noResults", { query })} />;
    if (status) return <EmptyState title={t("emptyStatus")} />;
    return renderEmpty(filters);
  }
  if (content.kind === "overview") {
    return (
      <LibraryOverview
        groups={content.groups}
        type={type}
        href={href}
        renderCard={(item) => renderCard(item, false)}
      />
    );
  }
  return (
    <>
      {status ? (
        <SectionHeader
          title={t(
            `group.${status === "watched" && type === "movie" ? "watchedMovie" : status}`,
          )}
        />
      ) : null}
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
