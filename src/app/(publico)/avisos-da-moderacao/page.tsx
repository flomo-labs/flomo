import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/app/_auth/session";
import {
  loadMyNotices,
  loadMyRestriction,
  loadMySanctionNotices,
  loadNoticeSummary,
} from "@/app/_moderation/queries";
import { BackLink } from "@/components/back-link";
import { EmptyState } from "@/components/empty-state";
import { ListSkeleton } from "@/components/loading/list-skeleton";
import { BackHeaderSkeleton } from "@/components/loading/back-header-skeleton";
import { LoadingRegion } from "@/components/loading/loading-region";
import type {
  NoticeLabels,
  SanctionLabels,
} from "@/components/moderation/labels";
import { NoticeList } from "@/components/moderation/notice-list";
import { RestrictionBanner } from "@/components/moderation/restriction-banner";
import { SanctionNoticeList } from "@/components/moderation/sanction-notice-list";
import { PageHeader } from "@/components/page-header";
import { SettingsSection } from "@/components/settings-section";

export const metadata: Metadata = { title: "Avisos da moderação · Flomo" };

export default function ModerationNoticesPage() {
  return (
    <Suspense
      fallback={
        <LoadingRegion className="flex flex-col gap-6">
          <BackHeaderSkeleton title="Avisos da moderação" />
          <ListSkeleton />
        </LoadingRegion>
      }
    >
      <ModerationNotices />
    </Suspense>
  );
}

async function ModerationNotices() {
  const user = await requireUser("/avisos-da-moderacao");
  const [notices, sanctions, restriction, summary, t] = await Promise.all([
    loadMyNotices(user),
    loadMySanctionNotices(user),
    loadMyRestriction(user),
    loadNoticeSummary(user),
    getTranslations("moderacao"),
  ]);
  const labels = t.raw("avisos") as NoticeLabels;
  const sanctionLabels = t.raw("sancoes") as SanctionLabels;
  return (
    <>
      <PageHeader
        back={<BackLink fallbackHref="/seguintes" />}
        title={labels.pageTitle}
      />
      <RestrictionBanner
        restriction={restriction}
        labels={sanctionLabels.restriction}
      />
      {sanctions.length > 0 ? (
        <SettingsSection
          title={sanctionLabels.avisos.sectionTitle}
          description={sanctionLabels.avisos.sectionDescription}
        >
          <SanctionNoticeList
            notices={sanctions}
            labels={sanctionLabels.avisos}
            contestLabels={labels}
            daysLabels={sanctionLabels}
            hasUnseen={summary.unseen > 0 && notices.length === 0}
          />
        </SettingsSection>
      ) : null}
      {notices.length === 0 ? (
        <EmptyState title={labels.empty} />
      ) : (
        <SettingsSection
          title={labels.sectionTitle}
          description={labels.sectionDescription}
        >
          <NoticeList
            notices={notices}
            labels={labels}
            hasUnseen={summary.unseen > 0}
          />
        </SettingsSection>
      )}
    </>
  );
}
