import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { requireUser } from "@/app/_auth/session";
import {
  IMPORTED_COOKIE,
  loadStatsOverview,
  parseRange,
} from "@/app/_stats/queries";
import { BackLink } from "@/components/back-link";
import { EmptyState } from "@/components/empty-state";
import { EmptyTv } from "@/components/illustrations/empty-tv";
import { LoadingRegion } from "@/components/loading/loading-region";
import { PageHeader } from "@/components/page-header";
import {
  StatsFilterMenu,
  StatsRangeSelect,
  type StatsControlsLabels,
} from "@/components/stats/stats-controls";
import { StatsSummary } from "@/components/stats/stats-summary";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { buildSummaryView } from "@/domain/stats/summary-view";
import { getOwnProfile, profilePath } from "@/app/_profile/queries";
import { isProvisionalHandle } from "@/contracts/profile";

export const metadata: Metadata = {
  title: "Estatísticas · Flomo",
  robots: { index: false },
};

export default function StatsPage({
  searchParams,
}: PageProps<"/estatisticas">) {
  return (
    <Suspense
      fallback={
        <LoadingRegion>
          <div aria-hidden className="flex flex-col gap-3">
            <Skeleton className="h-control w-64 rounded-full" />
            <Skeleton className="h-40 w-full" />
            <div className="grid gap-3 md:grid-cols-2">
              <Skeleton className="h-48" />
              <Skeleton className="h-48" />
            </div>
          </div>
        </LoadingRegion>
      }
    >
      <Stats searchParams={searchParams} />
    </Suspense>
  );
}

// Estatísticas do próprio usuário (#564): só quem entrou e só os números dele.
// Janela e importados chegam já aplicados; sem histórico, estado vazio.
async function Stats({
  searchParams,
}: Pick<PageProps<"/estatisticas">, "searchParams">) {
  const user = await requireUser("/estatisticas");
  const params = await searchParams;
  const range = parseRange(params.periodo);
  const store = await cookies();
  const includeImported = store.get(IMPORTED_COOKIE)?.value !== "0";
  const t = await getTranslations("Stats");
  const labels: StatsControlsLabels = {
    period: t("period"),
    ranges: {
      week: t("range.week"),
      month: t("range.month"),
      year: t("range.year"),
      all: t("range.all"),
    },
    filter: t("filter"),
    includeImported: t("includeImported"),
  };
  const overview = await loadStatsOverview(user, range);
  const view = overview ? buildSummaryView(overview, includeImported) : null;
  // Chega-se pelo perfil: sem tela anterior, Voltar leva ao perfil próprio.
  const profile = await getOwnProfile(user);
  const back = (
    <BackLink
      fallbackHref={
        profile && !isProvisionalHandle(profile.handle)
          ? profilePath(profile.handle)
          : "/"
      }
    />
  );
  if (!view) {
    return (
      <>
        <PageHeader title={t("title")} back={back} />
        <p role="alert" className="text-destructive">
          {t("loadError")}
        </p>
      </>
    );
  }
  if (view.isEmpty) {
    return (
      <>
        <PageHeader title={t("title")} back={back} />
        <EmptyState
          title={t("emptyTitle")}
          description={t("emptyDescription")}
          icon={<EmptyTv className="size-28" />}
          action={
            <Button render={<Link href="/descobrir" />} nativeButton={false}>
              {t("emptyAction")}
            </Button>
          }
        />
      </>
    );
  }
  return (
    <>
      <PageHeader
        title={t("title")}
        back={back}
        action={
          <StatsFilterMenu includeImported={includeImported} labels={labels} />
        }
      />
      <StatsRangeSelect value={range} labels={labels} />
      <StatsSummary view={view} />
    </>
  );
}
