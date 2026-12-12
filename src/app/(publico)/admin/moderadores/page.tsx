import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireAdminSection } from "@/app/_early-access/admin";
import { loadModerators } from "@/app/_moderation/roles-actions";
import { FormSkeleton } from "@/components/loading/form-skeleton";
import { LoadingRegion } from "@/components/loading/loading-region";
import { AssignModeratorForm } from "@/components/moderation/assign-moderator-form";
import type { ModeratorLabels } from "@/components/moderation/labels";
import { ModeratorList } from "@/components/moderation/moderator-list";
import { PageHeader } from "@/components/page-header";
import { SettingsSection } from "@/components/settings-section";

export default function ModeratorsAdminPage() {
  return (
    <Suspense
      fallback={
        <LoadingRegion>
          <FormSkeleton fields={3} />
        </LoadingRegion>
      }
    >
      <ModeratorsAdmin />
    </Suspense>
  );
}

async function ModeratorsAdmin() {
  await requireAdminSection("moderadores");
  const [moderators, t] = await Promise.all([
    loadModerators(),
    getTranslations("moderacao"),
  ]);
  if (!moderators) notFound();
  const labels = t.raw("moderadores") as ModeratorLabels;
  return (
    <>
      <PageHeader title={labels.pageTitle} />
      <SettingsSection
        title={labels.sectionTitle}
        description={labels.sectionDescription}
      >
        <AssignModeratorForm labels={labels} />
        <ModeratorList moderators={moderators} labels={labels} />
      </SettingsSection>
    </>
  );
}
