import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { searchCatalog } from "@/app/_catalog/gateway";
import { getCurrentUser } from "@/app/_auth/session";
import { loadRefsInLibrary } from "@/app/_library/queries";
import {
  QuickAddButton,
  type QuickAddLabels,
  type QuickAddState,
} from "@/components/catalog/quick-add-button";
import {
  getQuickAddLabels,
  getTitleQuickActionsLabels,
} from "@/components/catalog/quick-add-labels";
import { BackLink } from "@/components/back-link";
import { PosterRow } from "@/components/catalog/poster-row";
import { PosterRowGroup } from "@/components/catalog/poster-row-group";
import { RecentSearchChips } from "@/components/catalog/recent-search-chips";
import { getSearchRecentLabels } from "@/components/catalog/search-recent-labels";
import type { TitleQuickActionsLabels } from "@/components/catalog/title-quick-actions";
import { LoadingRegion } from "@/components/loading/loading-region";
import { PosterRowSkeleton } from "@/components/loading/poster-row-skeleton";
import { SearchForm } from "@/components/catalog/search-form";
import { SearchKindTabs } from "@/components/catalog/search-kind-tabs";
import { SearchMediaFilter } from "@/components/catalog/search-media-filter";
import { DiscoverHint } from "@/components/catalog/discover-hint";
import {
  DiscoverHintLink,
  discoverHintSummary,
} from "@/components/catalog/discover-hint-link";
import { EmptyState } from "@/components/empty-state";
import { Icon } from "@/components/icon";
import { PeopleResults } from "@/app/_people/people-results";
import { PaginationNav } from "@/components/pagination-nav";
import { Button } from "@/components/ui/button";
import { SEARCH_MAX_PAGE } from "@/contracts/catalog";
import { parseDiscoverHint } from "@/lib/discover-hint";
import type { SearchItem } from "@/domain/catalog/types";
import {
  mediaTypeOf,
  parseMedia,
  type SearchMedia,
  searchHref,
} from "@/lib/search-url";
import { titleRefPath } from "@/lib/title-paths";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Search");
  return { title: `${t("title")} · Flomo`, description: t("description") };
}

function firstValue(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

export default function BuscarPage({ searchParams }: PageProps<"/buscar">) {
  // Na largura do site, como as outras telas.
  return (
    // `data-search-page` esconde o campo do cabeçalho, para não haver dois.
    <div data-search-page className="flex w-full flex-col gap-4">
      <header className="flex items-center gap-3">
        <BackLink fallbackHref="/descobrir" />
        <SearchHeading />
      </header>
      <Suspense
        fallback={
          <LoadingRegion>
            <PosterRowSkeleton />
          </LoadingRegion>
        }
      >
        <SearchBody searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function SearchHeading() {
  const t = await getTranslations("Search");
  return <PageHeader title={t("title")} />;
}

async function SearchBody({
  searchParams,
}: {
  searchParams: PageProps<"/buscar">["searchParams"];
}) {
  const t = await getTranslations("Search");
  const params = await searchParams;
  const kind = firstValue(params.tipo) === "pessoas" ? "pessoas" : "titulos";
  const query = firstValue(params.q).trim();
  const media = parseMedia(firstValue(params.midia));
  // Página fora do intervalo vira a mais próxima (o TMDB só vai até a 500).
  const requested = Math.trunc(Number(firstValue(params.pagina))) || 1;
  const page = Math.min(Math.max(requested, 1), SEARCH_MAX_PAGE);

  // Sem termo não há o que mostrar: as listas ficam em Descobrir.
  if (!query) redirect("/descobrir");

  const canSearchPeople = Boolean(await getCurrentUser());
  const recentLabels = await getSearchRecentLabels();

  return (
    <>
      <SearchForm query={query} people={kind === "pessoas"} media={media} />
      <RecentSearchChips signedIn={canSearchPeople} labels={recentLabels} />
      {/* Abas na largura toda e o botão de filtro (só ícone) à direita. O
          botão fica nas duas abas (desativado em Usuários), para nada se
          mover na troca. */}
      {canSearchPeople || kind === "titulos" ? (
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <SearchKindTabs
              query={query}
              kind={kind}
              canSearchPeople={canSearchPeople}
              labels={{
                aria: t("kindLabel"),
                titles: t("kindTitles"),
                people: t("kindPeople"),
              }}
            />
          </div>
          <SearchMediaFilter
            query={query}
            media={media}
            disabled={kind === "pessoas"}
            labels={{
              filter: t("mediaLabel"),
              all: t("mediaAll"),
              series: t("mediaSeries"),
              movies: t("mediaMovies"),
            }}
          />
        </div>
      ) : null}
      {kind === "pessoas" ? (
        <PeopleResults query={query} />
      ) : (
        <Results query={query} page={page} media={media} />
      )}
    </>
  );
}

async function Results({
  query,
  page,
  media,
}: {
  query: string;
  page: number;
  media: SearchMedia;
}) {
  const t = await getTranslations("Search");
  const result = await searchCatalog({
    query,
    page,
    mediaType: mediaTypeOf(media),
  });

  if (!result.ok) {
    return (
      <p role="alert" className="text-destructive">
        {result.error.message}
      </p>
    );
  }
  const { items, totalPages, totalResults } = result.value;
  // Texto que parece filtro ("terror 2020"): atalho para o Descobrir. Só na
  // primeira página e sem mudar a busca por título.
  const hint = page === 1 ? parseDiscoverHint(query, new Date(), media) : null;
  if (items.length === 0) {
    // Página além do fim (link antigo): não diz que não há nada.
    if (page > 1) {
      return (
        <div className="flex flex-col items-start gap-3">
          <p className="text-muted-foreground">{t("emptyPage")}</p>
          <Button
            variant="outline"
            render={<Link href={searchHref({ query, media })} />}
            nativeButton={false}
          >
            {t("backToFirst")}
          </Button>
        </div>
      );
    }
    // Com tipo escolhido vale a mensagem que cita o tipo e sugere Tudo.
    if (hint && media === "tudo") {
      return (
        <EmptyState
          icon={<Icon name="search" className="size-7" />}
          title={t("emptyHintTitle")}
          description={t("emptyHintDescription", {
            query,
            filters: await discoverHintSummary(hint),
          })}
          action={<DiscoverHintLink hint={hint} />}
        />
      );
    }
    return (
      <EmptyState
        icon={<Icon name="search" className="size-7" />}
        title={
          media === "tudo"
            ? t("empty", { query })
            : t("emptyFiltered", { query, media })
        }
      />
    );
  }

  // Quais resultados já estão na biblioteca: uma consulta para a página toda.
  const user = await getCurrentUser();
  const owned = user
    ? ((await loadRefsInLibrary(
        user,
        items.map((item) => item.ref),
      )) ?? [])
    : [];
  const states = new Map(
    owned.map((r) => [
      `${r.ref.mediaType}-${r.ref.externalId}`,
      { status: r.status, titleId: r.titleId, hidden: r.hidden },
    ]),
  );
  const quickAdd = await getQuickAddLabels();
  const quickActions = await getTitleQuickActionsLabels();

  return (
    <section aria-label={t("title")} className="flex flex-col gap-4">
      {hint ? <DiscoverHint hint={hint} /> : null}
      <p className="text-xs text-muted-foreground">
        {t("results", { count: totalResults, query })}
      </p>
      <PosterRowGroup>
        {items.map((item) => (
          <li
            key={`${item.ref.mediaType}-${item.ref.externalId}`}
            className="relative"
          >
            <ResultRow
              item={item}
              state={
                states.get(`${item.ref.mediaType}-${item.ref.externalId}`) ??
                null
              }
              quickAdd={quickAdd}
              quickActions={quickActions}
            />
          </li>
        ))}
      </PosterRowGroup>
      <PaginationNav
        page={result.value.page}
        lastPage={Math.min(totalPages, SEARCH_MAX_PAGE)}
        hrefOf={(target) => searchHref({ query, media, page: target })}
        labels={{
          aria: t("pagination"),
          previous: t("previous"),
          next: t("next"),
          goTo: (n) => t("goToPage", { page: n }),
        }}
      />
    </section>
  );
}

async function ResultRow({
  item,
  state,
  quickAdd,
  quickActions,
}: {
  item: SearchItem;
  state: QuickAddState | null;
  quickAdd: QuickAddLabels;
  quickActions: TitleQuickActionsLabels;
}) {
  const t = await getTranslations();
  const year = item.releaseDate?.slice(0, 4) ?? t("Search.unknownYear");
  const facts = [t(`MediaType.${item.ref.mediaType}`), year];
  // A linha inteira leva ao título (link estendido por `after:inset-0`) e os
  // botões ficam por cima, sem aninhar interativos.
  return (
    <PosterRow
      plain
      size="sm"
      centered
      posterPath={item.posterPath}
      posterAlt={t("Title.poster", { title: item.title })}
      trailing={
        <QuickAddButton
          target={item.ref}
          title={item.title}
          state={state}
          labels={quickAdd}
          menu={quickActions}
          className="relative z-10 shrink-0"
        />
      }
    >
      <h2 className="font-semibold break-words">
        <Link
          href={titleRefPath(item.ref)}
          prefetch={false}
          className="outline-none after:absolute after:inset-0 focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset"
        >
          {item.title}
        </Link>
      </h2>
      <p className="text-sm text-muted-foreground break-words">
        {facts.join(" · ")}
        {item.originalTitle !== item.title ? (
          <span className="italic"> · {item.originalTitle}</span>
        ) : null}
      </p>
      <p className="line-clamp-2 hidden text-sm break-words text-muted-foreground md:block">
        {item.overview ?? t("Search.noOverview")}
      </p>
    </PosterRow>
  );
}
