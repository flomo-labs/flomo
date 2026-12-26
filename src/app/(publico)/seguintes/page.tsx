import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { EmptyTv } from "@/components/illustrations/empty-tv";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { getCurrentUser, requireUser } from "@/app/_auth/session";
import { HandleReminder } from "@/app/_profile/handle-reminder";
import { followingLabels, loadFollowing } from "@/app/_library/following";
import { FollowingList } from "@/app/_library/following-list";
import { currentRewatchSeason } from "@/app/_recap/season";
import { LoadingRegion } from "@/components/loading/loading-region";
import { PosterRowSkeleton } from "@/components/loading/poster-row-skeleton";
import { dayLabel, rewatchText } from "@/components/rewatch/format";
import { RewatchEntryCard } from "@/components/rewatch/entry/rewatch-entry-card";
import { Button } from "@/components/ui/button";
import { CATALOG_COUNTRY } from "@/domain/catalog/types";
import { todayIn } from "@/domain/library/watch-date";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Following");
  return { title: `${t("title")} · Flomo`, description: t("description") };
}

export default function SeguintesPage() {
  return (
    <>
      <Heading />
      <Suspense>
        <RewatchEntry />
      </Suspense>
      <Suspense>
        <HandleReminder />
      </Suspense>
      <Suspense
        fallback={
          <LoadingRegion>
            <PosterRowSkeleton className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2" />
          </LoadingRegion>
        }
      >
        <Body />
      </Suspense>
    </>
  );
}

async function Heading() {
  const t = await getTranslations("Following");
  return <PageHeader title={t("title")} />;
}

// Entrada do Rewatch (#1024), só na temporada.
async function RewatchEntry() {
  const user = await getCurrentUser();
  const season = user ? currentRewatchSeason() : null;
  if (!season) return null;
  const { t } = await rewatchText();
  return (
    <RewatchEntryCard
      year={season.year}
      labels={{
        title: t("entry.title", { year: season.year }),
        note: t("entry.note", { day: dayLabel(season.lastDay) }),
        action: t("entry.action"),
        dismiss: t("entry.dismiss"),
      }}
    />
  );
}

async function Body() {
  const t = await getTranslations("Following");
  await requireUser("/seguintes");
  const rows = await loadFollowing();

  const fallback =
    rows === null ? (
      <p role="alert" className="text-destructive">
        {t("unavailable")}
      </p>
    ) : (
      <EmptyState
        icon={<EmptyTv className="size-28" />}
        title={t("emptyTitle")}
        description={t("empty")}
        action={
          <Button render={<Link href="/descobrir" />} nativeButton={false}>
            {t("search")}
          </Button>
        }
      />
    );

  return (
    <FollowingList
      rows={rows ?? []}
      today={todayIn(CATALOG_COUNTRY, new Date())}
      labels={await followingLabels()}
      fallback={fallback}
    />
  );
}
