import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { loadYearRecap } from "@/app/_recap/queries";
import { requireRewatchSeason } from "@/app/_recap/season";
import { BackLink } from "@/components/back-link";
import { EmptyState } from "@/components/empty-state";
import { EmptyTv } from "@/components/illustrations/empty-tv";
import { PageHeader } from "@/components/page-header";
import { RewatchBlocks } from "@/components/rewatch/blocks/rewatch-blocks";
import { dayLabel, rewatchText } from "@/components/rewatch/format";
import { RewatchHero } from "@/components/rewatch/rewatch-hero";
import { RewatchLoading } from "@/components/rewatch/rewatch-loading";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Rewatch · Flomo",
  robots: { index: false },
};

export default function RewatchPage() {
  return (
    <Suspense fallback={<RewatchLoading />}>
      <Rewatch />
    </Suspense>
  );
}

// Rewatch (#460): o ano do próprio usuário em blocos. Sem nenhum registro no
// ano, só o convite.
async function Rewatch() {
  const { user, year, lastDay } = await requireRewatchSeason("/rewatch");
  const [text, recap] = await Promise.all([
    rewatchText(),
    loadYearRecap(user, year),
  ]);
  const { t } = text;
  if (!recap?.watchTime) {
    return (
      <>
        <PageHeader title={t("title")} back={<BackLink />} />
        {recap ? (
          <EmptyState
            title={t("empty.title")}
            description={t("empty.description")}
            icon={<EmptyTv className="size-28" />}
            action={
              <Button render={<Link href="/descobrir" />} nativeButton={false}>
                {t("empty.action")}
              </Button>
            }
          />
        ) : (
          <p role="alert" className="text-destructive">
            {t("loadError")}
          </p>
        )}
      </>
    );
  }
  return (
    <div className="flex flex-col gap-4 md:gap-5">
      <BackLink />
      <RewatchHero text={text} year={year} lastDay={dayLabel(lastDay)} />
      <RewatchBlocks recap={recap} text={text} />
    </div>
  );
}
