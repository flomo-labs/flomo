import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { requireUser } from "@/app/_auth/session";
import {
  IMPORTED_COOKIE,
  loadStatsDetail,
  parseOffset,
  parseRange,
} from "@/app/_stats/queries";
import { BackLink } from "@/components/back-link";
import { EmptyState } from "@/components/empty-state";
import { EmptyTv } from "@/components/illustrations/empty-tv";
import { BackHeaderSkeleton } from "@/components/loading/back-header-skeleton";
import { LoadingRegion } from "@/components/loading/loading-region";
import { PageHeader } from "@/components/page-header";
import { StatsDetail } from "@/components/stats/stats-detail";
import { StatsFilterMenu } from "@/components/stats/stats-controls";
import {
  StatsToolbar,
  statsControlsLabels,
} from "@/components/stats/stats-toolbar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { buildDetailView, parseBlock } from "@/domain/stats/detail-view";

export const metadata: Metadata = {
  title: "Estatísticas · Flomo",
  robots: { index: false },
};

export default function StatsDetailPage({
  params,
  searchParams,
}: PageProps<"/estatisticas/[bloco]">) {
  return (
    <Suspense
      fallback={
        <LoadingRegion>
          <div aria-hidden className="flex flex-col gap-3">
            <BackHeaderSkeleton />
            <Skeleton className="h-control w-64 rounded-full" />
            <Skeleton className="h-64 w-full" />
            <div className="grid gap-3 md:grid-cols-2">
              <Skeleton className="h-48" />
              <Skeleton className="h-48" />
            </div>
          </div>
        </LoadingRegion>
      }
    >
      <Detail params={params} searchParams={searchParams} />
    </Suspense>
  );
}

// Detalhe de um bloco do resumo (#860): só do próprio usuário, na mesma janela
// e com o mesmo interruptor de importados do resumo.
async function Detail({
  params,
  searchParams,
}: Pick<PageProps<"/estatisticas/[bloco]">, "params" | "searchParams">) {
  const block = parseBlock((await params).bloco);
  if (!block) notFound();
  const user = await requireUser(`/estatisticas/${block}`);
  const query = await searchParams;
  const range = parseRange(query.periodo);
  const back = range === "all" ? 0 : parseOffset(query.deslocamento);
  const includeImported = (await cookies()).get(IMPORTED_COOKIE)?.value !== "0";
  const t = await getTranslations("Stats");
  const labels = await statsControlsLabels();
  const title = t(
    block === "tempo"
      ? "time"
      : block === "filmes"
        ? "movies"
        : block === "notas"
          ? "ratings"
          : "episodes",
  );
  const backLink = (
    <BackLink
      fallbackHref={`/estatisticas?${new URLSearchParams({
        periodo: range,
        ...(back > 0 ? { deslocamento: String(back) } : {}),
      })}`}
    />
  );
  const loaded = await loadStatsDetail(user, range, back);
  if (!loaded) {
    return (
      <>
        <PageHeader title={title} back={backLink} />
        <p role="alert" className="text-destructive">
          {t("loadError")}
        </p>
      </>
    );
  }
  const view = buildDetailView(
    block,
    loaded.overview,
    loaded.detail,
    includeImported,
  );
  return (
    <>
      <PageHeader
        title={title}
        back={backLink}
        action={
          <StatsFilterMenu includeImported={includeImported} labels={labels} />
        }
      />
      <StatsToolbar
        path={`/estatisticas/${block}`}
        window={view.window}
        back={back}
      />
      {view.isEmpty ? (
        <EmptyState
          title={t("detailEmptyTitle")}
          description={t("detailEmptyDescription")}
          icon={<EmptyTv className="size-28" />}
          action={
            <Button render={<Link href="/descobrir" />} nativeButton={false}>
              {t("emptyAction")}
            </Button>
          }
        />
      ) : (
        <StatsDetail view={view} />
      )}
    </>
  );
}
