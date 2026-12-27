import type { Metadata } from "next";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { PageHeader } from "@/components/page-header";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { getCurrentUser } from "@/app/_auth/session";
import { DISCOVER_PIN_COOKIE } from "@/app/_catalog/discover-pin";
import { setDiscoverFiltersPinned } from "@/app/_catalog/discover-pin-actions";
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
  DISCOVER_RATING_STEPS,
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
      <PageHeader title={t("title")} />
      <Suspense
        fallback={
          <LoadingRegion>
            <ShelfSkeleton />
          </LoadingRegion>
        }
      >
        <DiscoverBody searchParams={searchParams} />
      </Suspense>
      <RoadmapTeaser />
    </>
  );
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
  const user = await getCurrentUser();
  const parsed = parseDiscoverParams(params, now);
  // Visitante não tem "Ocultar o que já vi", mesmo com o parâmetro na URL.
  const state = { ...parsed, hideSeen: parsed.hideSeen && user !== null };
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
    ratingAll: t("filters.ratingAll"),
    ratingSteps: Object.fromEntries(
      DISCOVER_RATING_STEPS.map((s) => [
        s,
        t("filters.ratingStep", { stars: s.replace(".", ",") }),
      ]),
    ) as DiscoverFilterLabels["ratingSteps"],
    sort: t("filters.sort"),
    sortAria: t("filters.sortAria"),
    sorts: Object.fromEntries(
      DISCOVER_SORTS.map((s) => [s, t(`filters.sorts.${s}`)]),
    ) as DiscoverFilterLabels["sorts"],
    clear: t("filters.clear"),
    hideSeen: t("filters.hideSeen"),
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
        canHideSeen={user !== null}
        onPinnedChange={setDiscoverFiltersPinned}
      >
        {grid ? (
          <DiscoverGrid state={state} user={user} />
        ) : (
          <DiscoverShelves state={state} />
        )}
      </DiscoverFilterBar>
    </DiscoverCountProvider>
  );
}
