"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { EmptyState } from "@/components/empty-state";
import { FilterMenu } from "@/components/filter-menu";
import { EmptyTv } from "@/components/illustrations/empty-tv";
import { PageHeader } from "@/components/page-header";
import { SectionHeader } from "@/components/section-header";
import { Button } from "@/components/ui/button";
import { LIBRARY_STATUSES } from "@/domain/library/values";
import { cn } from "@/lib/utils";
import { LibraryBatches } from "./library-batches";
import { LibraryOverview } from "./library-overview";
import {
  LIBRARY_TYPES,
  LIBRARY_VIEWS,
  libraryHref,
  parseLibraryFilters,
  parseLibraryType,
  type LibraryFilterState,
  type LibraryType,
  type LibraryView,
} from "./library-view";
import {
  useLibraryContent,
  type InitialLibraryContent,
} from "./use-library-content";

// A tela da Biblioteca. Os filtros (tipo na rota; visão e situação na busca da
// URL) mudam pela API de histórico, sem navegar: o conteúdo anterior fica na
// tela, esmaecido, até o novo chegar. Trocar no menu substitui a entrada do
// histórico; abrir uma seção cria uma, para "voltar" retornar à visão geral.
export function LibraryBrowser({
  initial,
  importAction,
}: {
  initial: InitialLibraryContent;
  // Convite de importação da Biblioteca toda vazia, quando há.
  importAction?: ReactNode;
}) {
  const t = useTranslations("LibraryPage");
  const pathname = usePathname();
  const params = useSearchParams();
  const filters = parseLibraryFilters(parseLibraryType(pathname), {
    visao: params.get("visao"),
    situacao: params.get("situacao"),
  });
  const library = useLibraryContent(filters, initial);
  const { shown } = library;

  function replace(next: Partial<LibraryFilterState>) {
    window.history.replaceState(null, "", libraryHref({ ...filters, ...next }));
  }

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
    const href = link.getAttribute("href")!;
    if (href.startsWith("/biblioteca")) {
      event.preventDefault();
      window.history.pushState(null, "", href);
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
        title={t("title")}
        action={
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
                options: LIBRARY_VIEWS.map((v) => ({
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
        }
      />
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
        <Content
          filters={shown.filters}
          content={shown.content}
          importAction={importAction}
          library={library}
        />
      </div>
      <p role="status" className="sr-only">
        {library.pending
          ? t("updating")
          : library.announced > 0
            ? t("loaded", { count: library.announced })
            : ""}
      </p>
    </>
  );
}

function Content({
  filters,
  content,
  importAction,
  library,
}: InitialLibraryContent & {
  importAction?: ReactNode;
  library: ReturnType<typeof useLibraryContent>;
}) {
  const t = useTranslations("LibraryPage");
  const { type, view, status } = filters;
  const empty =
    content.kind === "overview"
      ? content.groups.length === 0
      : content.items.length === 0 && !content.nextCursor;
  if (empty) {
    if (status) return <EmptyState title={t("emptyStatus")} />;
    if (view === "hidden") return <EmptyState title={t("emptyHidden")} />;
    return (
      <EmptyState
        title={t("emptyAllTitle")}
        description={t("emptyAll")}
        icon={<EmptyTv className="size-28" />}
        action={
          <Button render={<Link href="/descobrir" />} nativeButton={false}>
            {t("search")}
          </Button>
        }
        // Só a Biblioteca toda vazia oferece trazer o histórico de outro
        // serviço.
        secondaryAction={type === "all" ? importAction : undefined}
      />
    );
  }
  if (content.kind === "overview") {
    return <LibraryOverview groups={content.groups} type={type} />;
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
        hasMore={content.nextCursor !== null}
        loading={library.loadingMore}
        failed={library.moreFailed}
        onLoadMore={library.loadMore}
      />
    </>
  );
}
