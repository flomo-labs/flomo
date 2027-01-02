import type { Metadata } from "next";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { DISCOVER_PIN_COOKIE } from "@/app/_catalog/discover-pin";
import { setDiscoverFiltersPinned } from "@/app/_catalog/discover-pin-actions";
import { DiscoverCustomizeAction } from "@/app/_catalog/discover-customize-action";
import { DiscoverGrid } from "@/app/_catalog/discover-grid";
import { DiscoverShelves } from "@/app/_catalog/discover-shelves";
import { ShelfSkeleton } from "@/components/catalog/shelf";
import {
  DiscoverFilterBar,
  type DiscoverFilterLabels,
} from "@/components/catalog/discover-filter-bar";
import { DiscoverCountProvider } from "@/components/catalog/discover-result-count";
import { LoadingRegion } from "@/components/loading/loading-region";
import { RoadmapTeaser } from "@/components/roadmap-teaser";
import {
  DISCOVER_MIN_YEAR,
  DISCOVER_SORTS,
  DISCOVER_YEAR_BANDS,
} from "@/contracts/catalog";
import {
  currentYearLimit,
  hasGridFilters,
  parseDiscoverParams,
} from "@/lib/discover-url";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Discover");
  return { title: `${t("title")} · Flomo`, description: t("description") };
}

export default async function DescobrirPage({
  searchParams,
}: PageProps<"/descobrir">) {
  const t = await getTranslations("Discover");
  return (
    <>
      <PageHeader
        title={t("title")}
        action={
          <Suspense fallback={null}>
            <CustomizeAction searchParams={searchParams} />
          </Suspense>
        }
      />
      <Suspense
        fallback={
          <LoadingRegion className="flex flex-col gap-6">
            <div className="flex gap-2">
              {[0, 1, 2].map((n) => (
                <Skeleton
                  key={n}
                  className="h-control pointer-coarse:h-touch w-20 rounded-full"
                />
              ))}
            </div>
            {/* Três prateleiras: passam da dobra, e o que vem depois não
                aparece no meio da tela para descer em seguida. */}
            {[0, 1, 2].map((n) => (
              <div key={n} className="flex flex-col gap-3">
                <Skeleton className="h-7 w-32" />
                <ShelfSkeleton />
              </div>
            ))}
          </LoadingRegion>
        }
      >
        <DiscoverBody searchParams={searchParams} />
      </Suspense>
      <RoadmapTeaser />
    </>
  );
}

// "Personalizar" vale para as listas, então some quando a grade de filtros está
// no lugar delas.
async function CustomizeAction({
  searchParams,
}: {
  searchParams: PageProps<"/descobrir">["searchParams"];
}) {
  const params = await searchParams;
  await connection();
  if (hasGridFilters(parseDiscoverParams(params, new Date()))) return null;
  return <DiscoverCustomizeAction />;
}

// O estado dos filtros vem da URL: sem filtro (além do tipo), as prateleiras;
// com algum, a grade de resultados no lugar delas.
async function DiscoverBody({
  searchParams,
}: {
  searchParams: PageProps<"/descobrir">["searchParams"];
}) {
  const t = await getTranslations("Discover");
  const params = await searchParams;
  // Lê o relógio só na requisição: sem isto o Next acusa `new Date()` ao
  // pré-renderizar (inclusive no prefetch) o corpo do Descobrir.
  await connection();
  const now = new Date();
  const state = parseDiscoverParams(params, now);
  const grid = hasGridFilters(state);
  const pinned = (await cookies()).get(DISCOVER_PIN_COOKIE)?.value === "1";

  const labels: DiscoverFilterLabels = {
    group: t("filters.group"),
    media: t("filters.media"),
    mediaAria: t("mediaNav"),
    mediaAll: t("media.tudo"),
    mediaSeries: t("media.series"),
    mediaMovies: t("media.filmes"),
    mediaNovelas: t("media.novelas"),
    mediaAnimes: t("media.animes"),
    mediaProgramas: t("media.programas"),
    mediaDocumentarios: t("media.documentarios"),
    genre: t("filters.genreAria"),
    provider: t("filters.provider"),
    providerAll: t("allProviders"),
    year: t("filters.year"),
    yearAll: t("filters.yearAll"),
    yearExactItem: t("filters.yearExactItem"),
    yearExact: {
      title: t("filters.yearExact.title"),
      description: t("filters.yearExact.description"),
      field: t("filters.yearExact.field"),
      invalid: t("filters.yearExact.invalid", {
        min: DISCOVER_MIN_YEAR,
        max: currentYearLimit(now),
      }),
      confirm: t("filters.yearExact.confirm"),
    },
    yearBands: Object.fromEntries(
      DISCOVER_YEAR_BANDS.map((b) => [b, t(`filters.yearBands.${b}`)]),
    ) as DiscoverFilterLabels["yearBands"],
    rating: t("filters.rating"),
    ratingRange: {
      all: t("filters.ratingAll"),
      range: t.raw("filters.ratingRange") as string,
      star: t.raw("filters.ratingStar") as string,
      stars: t.raw("filters.ratingStars") as string,
      minThumb: t("filters.ratingMin"),
      maxThumb: t("filters.ratingMax"),
      clear: t("filters.clear"),
      clearAria: t("filters.ratingClear"),
    },
    sort: t("filters.sort"),
    sortAria: t("filters.sortAria"),
    sorts: Object.fromEntries(
      DISCOVER_SORTS.map((s) => [s, t(`filters.sorts.${s}`)]),
    ) as DiscoverFilterLabels["sorts"],
    clear: t("filters.clear"),
    count: {
      one: t.raw("filters.count.one") as string,
      other: t.raw("filters.count.other") as string,
    },
    active: {
      group: t("filters.active.group"),
      remove: t.raw("filters.active.remove") as string,
    },
    pin: {
      pin: t("filters.pin.pin"),
      unpin: t("filters.pin.unpin"),
      aside: t("filters.pin.aside"),
    },
    sheet: {
      open: t("filters.sheet.open"),
      title: t("filters.sheet.title"),
      description: t("filters.sheet.description"),
      confirm: t("filters.sheet.confirm"),
    },
  };

  return (
    <DiscoverCountProvider>
      <DiscoverFilterBar
        state={state}
        labels={labels}
        maxYear={currentYearLimit(now)}
        pinned={pinned}
        onPinnedChange={setDiscoverFiltersPinned}
      >
        {grid ? (
          <DiscoverGrid state={state} />
        ) : (
          <DiscoverShelves state={state} />
        )}
      </DiscoverFilterBar>
    </DiscoverCountProvider>
  );
}
