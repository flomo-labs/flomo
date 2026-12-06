import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireAdminSection } from "@/app/_early-access/admin";
import { loadAdminData } from "@/app/_early-access/queries";
import { FormSkeleton } from "@/components/loading/form-skeleton";
import { LoadingRegion } from "@/components/loading/loading-region";
import { FeatureStateList } from "@/components/early-access/feature-state-list";
import { GrantAccessForm } from "@/components/early-access/grant-access-form";
import { InviteCodeManager } from "@/components/early-access/invite-code-manager";
import { MemberList } from "@/components/early-access/member-list";
import { RequestQueue } from "@/components/early-access/request-queue";
import type { AdminLabels } from "@/components/early-access/labels";
import { SettingsSection } from "@/components/settings-section";

export default function EarlyAccessAdminPage() {
  return (
    <Suspense
      fallback={
        <LoadingRegion>
          <FormSkeleton fields={3} />
        </LoadingRegion>
      }
    >
      <EarlyAccessAdmin />
    </Suspense>
  );
}

async function EarlyAccessAdmin() {
  const user = await requireAdminSection("acesso-antecipado");
  const [data, t] = await Promise.all([
    loadAdminData(user),
    getTranslations("acessoAntecipado"),
  ]);
  if (!data) notFound();
  const labels = t.raw("admin") as AdminLabels;
  return (
    <>
      <PageHeader title={labels.pageTitle} />
      <SettingsSection
        title={labels.featuresTitle}
        description={labels.featuresDescription}
      >
        <FeatureStateList features={data.features} labels={labels} />
      </SettingsSection>
      <SettingsSection
        title={labels.requestsTitle}
        description={labels.requestsDescription}
      >
        <RequestQueue requests={data.requests} labels={labels} />
      </SettingsSection>
      <SettingsSection
        title={labels.membersTitle}
        description={labels.membersDescription}
      >
        <GrantAccessForm labels={labels} />
        <MemberList members={data.members} labels={labels} />
      </SettingsSection>
      <SettingsSection
        title={labels.codesTitle}
        description={labels.codesDescription}
      >
        <InviteCodeManager codes={data.codes} labels={labels} />
      </SettingsSection>
    </>
  );
}
