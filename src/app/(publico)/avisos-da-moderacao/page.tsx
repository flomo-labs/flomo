import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/app/_auth/session";
import { loadMyNotices, loadNoticeSummary } from "@/app/_moderation/queries";
import { FormSkeleton } from "@/components/loading/form-skeleton";
import { LoadingRegion } from "@/components/loading/loading-region";
import type { NoticeLabels } from "@/components/moderation/labels";
import { NoticeList } from "@/components/moderation/notice-list";
import { PageHeader } from "@/components/page-header";
import { SettingsSection } from "@/components/settings-section";

export const metadata: Metadata = { title: "Avisos da moderação · Flomo" };

export default function ModerationNoticesPage() {
  return (
    <Suspense
      fallback={
        <LoadingRegion>
          <FormSkeleton fields={3} />
        </LoadingRegion>
      }
    >
      <ModerationNotices />
    </Suspense>
  );
}

async function ModerationNotices() {
  const user = await requireUser("/avisos-da-moderacao");
  const [notices, summary, t] = await Promise.all([
    loadMyNotices(user),
    loadNoticeSummary(user),
    getTranslations("moderacao"),
  ]);
  const labels = t.raw("avisos") as NoticeLabels;
  return (
    <>
      <PageHeader title={labels.pageTitle} />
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
    </>
  );
}
