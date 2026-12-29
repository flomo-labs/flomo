import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireAdminSection } from "@/app/_early-access/admin";
import { loadAdminData } from "@/app/_early-access/queries";
import { loadNoticeEmails } from "@/app/_notice-emails/queries";
import { FormSkeleton } from "@/components/loading/form-skeleton";
import { LoadingRegion } from "@/components/loading/loading-region";
import { FeatureStateList } from "@/components/early-access/feature-state-list";
import { GrantAccessForm } from "@/components/early-access/grant-access-form";
import { InviteCodeManager } from "@/components/early-access/invite-code-manager";
import { MemberList } from "@/components/early-access/member-list";
import { NoticeEmailList } from "@/components/early-access/notice-email-list";
import { RequestQueue } from "@/components/early-access/request-queue";
import type { AdminLabels } from "@/components/early-access/labels";
import { SettingsSection } from "@/components/settings-section";

// O envio do aviso por e-mail (Server Action desta página) leva um lote de até
// 50 pessoas com pausa entre elas.
export const maxDuration = 60;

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
  const noticeEmails = await loadNoticeEmails(data.features);
  const labels = t.raw("admin") as AdminLabels;
  return (
    <>
      <SettingsSection
        title={labels.featuresTitle}
        description={labels.featuresDescription}
      >
        <FeatureStateList
          features={data.features}
          memberCount={data.members.length}
          noticeEmails={noticeEmails}
          labels={labels}
        />
      </SettingsSection>
      {noticeEmails.length > 0 ? (
        <SettingsSection
          title={labels.noticeEmailsTitle}
          description={labels.noticeEmailsDescription}
        >
          <NoticeEmailList items={noticeEmails} labels={labels} />
        </SettingsSection>
      ) : null}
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
