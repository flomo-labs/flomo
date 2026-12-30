import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/app/_auth/session";
import { loadFeaturesInTest } from "@/app/_early-access/feedback";
import { loadMyAccess } from "@/app/_early-access/queries";
import { RedeemCodeForm } from "@/components/early-access/redeem-code-form";
import { RequestAccessCard } from "@/components/early-access/request-access-card";
import type { MyLabels } from "@/components/early-access/labels";
import { FormSkeleton } from "@/components/loading/form-skeleton";
import { LoadingRegion } from "@/components/loading/loading-region";
import { ContactInfo } from "@/components/contact-info";
import { FeedbackButton } from "@/components/feedback/feedback-button";
import { SettingsSection } from "@/components/settings-section";
import { SettingsRow, SettingsRows } from "@/components/settings-rows";

export const metadata: Metadata = {
  title: "Acesso antecipado · Configurações · Flomo",
};

export default function AcessoAntecipadoPage() {
  return (
    <Suspense
      fallback={
        <SettingsSection title="Acesso antecipado">
          <LoadingRegion>
            <FormSkeleton fields={1} />
          </LoadingRegion>
        </SettingsSection>
      }
    >
      <MyAccess />
    </Suspense>
  );
}

// Pedido de acesso e código de convite. Sem selo no resto do app: só quem
// abre esta tela vê o estado. Quem já está no programa só lê o aviso.
async function MyAccess() {
  const user = await requireUser("/configuracoes/acesso-antecipado");
  const [access, t] = await Promise.all([
    loadMyAccess(user),
    getTranslations("acessoAntecipado"),
  ]);
  const labels = t.raw("me") as MyLabels;
  if (access.member) {
    const inTest = await loadFeaturesInTest(user);
    return (
      <>
        <SettingsSection
          title={labels.memberTitle}
          description={labels.memberDescription}
        >
          <></>
        </SettingsSection>
        {inTest.length > 0 ? (
          <SettingsSection
            title="Em teste para você"
            description="Conte o que achou. Não inclua dados de outras pessoas."
          >
            <SettingsRows>
              {inTest.map((feature) => (
                <SettingsRow key={feature.key}>
                  <span className="font-medium">{feature.name}</span>
                  <FeedbackButton
                    featureKey={feature.key}
                    featureName={feature.name}
                  />
                </SettingsRow>
              ))}
            </SettingsRows>
            <p className="text-sm text-muted-foreground">
              Para relatar um erro, escreva para <ContactInfo />.
            </p>
          </SettingsSection>
        ) : null}
      </>
    );
  }
  return (
    <>
      <SettingsSection
        title={labels.requestTitle}
        description={labels.requestDescription}
      >
        <RequestAccessCard status={access.request} labels={labels} />
      </SettingsSection>
      <SettingsSection title={labels.redeemTitle}>
        <RedeemCodeForm labels={labels} />
      </SettingsSection>
    </>
  );
}
