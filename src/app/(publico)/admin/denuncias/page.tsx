import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import {
  loadContestQueue,
  loadQueue,
  loadSanctionContestQueue,
} from "@/app/_moderation/actions";
import { loadRoles, requireAdminSection } from "@/app/_early-access/admin";
import { FormSkeleton } from "@/components/loading/form-skeleton";
import { LoadingRegion } from "@/components/loading/loading-region";
import { ContestQueue } from "@/components/moderation/contest-queue";
import type {
  ContestLabels,
  QueueLabels,
  SanctionLabels,
} from "@/components/moderation/labels";
import { ReportQueue } from "@/components/moderation/report-queue";
import { SanctionContestQueue } from "@/components/moderation/sanction-contest-queue";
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
  const [reports, contestQueue, sanctionQueue, roles, t] = await Promise.all([
    loadQueue(),
    loadContestQueue(),
    // `null` sem a permissão `sanctions` (#801): a seção e o botão somem.
    loadSanctionContestQueue(),
    loadRoles(),
    getTranslations("moderacao"),
  ]);
  if (!reports || !contestQueue) notFound();
  const labels = t.raw("fila") as QueueLabels;
  const contestLabels = t.raw("contestacoes") as ContestLabels;
  const sanctionLabels = t.raw("sancoes") as SanctionLabels;
  return (
    <>
      <PageHeader title={labels.pageTitle} />
      <SettingsSection
        title={labels.sectionTitle}
        description={labels.sectionDescription}
      >
        <ReportQueue
          reports={reports}
          labels={labels}
          sanctionLabels={sanctionLabels}
          canSanction={sanctionQueue !== null}
          canBan={roles.includes("admin")}
        />
      </SettingsSection>
      <SettingsSection
        title={contestLabels.sectionTitle}
        description={contestLabels.sectionDescription}
      >
        <ContestQueue
          contests={contestQueue.contests}
          currentUserId={contestQueue.currentUserId}
          labels={contestLabels}
        />
      </SettingsSection>
      {sanctionQueue ? (
        <SettingsSection
          title={sanctionLabels.contestacoes.sectionTitle}
          description={sanctionLabels.contestacoes.sectionDescription}
        >
          <SanctionContestQueue
            contests={sanctionQueue.contests}
            currentUserId={sanctionQueue.currentUserId}
            labels={sanctionLabels.contestacoes}
            kinds={sanctionLabels.kinds}
          />
        </SettingsSection>
      ) : null}
    </>
  );
}
