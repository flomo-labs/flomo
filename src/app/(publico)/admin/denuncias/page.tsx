import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { loadQueue } from "@/app/_moderation/actions";
import { requireAdminSection } from "@/app/_early-access/admin";
import { FormSkeleton } from "@/components/loading/form-skeleton";
import { LoadingRegion } from "@/components/loading/loading-region";
import type { QueueLabels } from "@/components/moderation/labels";
import { ReportQueue } from "@/components/moderation/report-queue";
import { PageHeader } from "@/components/page-header";
import { SettingsSection } from "@/components/settings-section";

export default function ReportsAdminPage() {
  return (
    <Suspense
      fallback={
        <LoadingRegion>
          <FormSkeleton fields={3} />
        </LoadingRegion>
      }
    >
      <ReportsAdmin />
    </Suspense>
  );
}

async function ReportsAdmin() {
  await requireAdminSection("denuncias");
  const [reports, t] = await Promise.all([
    loadQueue(),
    getTranslations("moderacao"),
  ]);
  if (!reports) notFound();
  const labels = t.raw("fila") as QueueLabels;
  return (
    <>
      <PageHeader title={labels.pageTitle} />
      <SettingsSection
        title={labels.sectionTitle}
        description={labels.sectionDescription}
      >
        <ReportQueue reports={reports} labels={labels} />
      </SettingsSection>
    </>
  );
}
