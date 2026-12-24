import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { SettingsSection } from "@/components/settings-section";
import { FixedSettingsRows } from "@/components/settings/fixed-settings-rows";
import { FormSkeleton } from "@/components/loading/form-skeleton";
import { LoadingRegion } from "@/components/loading/loading-region";
import { requireUser } from "@/app/_auth/session";
import { EmailPreferenceSwitches } from "@/app/_email/email-preference-switches";
import { loadEmailPreferences } from "@/app/_email/preferences-queries";
import { BirthDateReminder } from "@/app/_privacy/birth-date-reminder";
import { NotificationPreferenceSwitches } from "@/app/_notifications/notification-preference-switches";
import { loadNotificationPreferences } from "@/app/_notifications/preferences-queries";

export const metadata: Metadata = {
  title: "Notificações · Configurações · Flomo",
};

const FIXED = ["moderation", "report", "contest"] as const;
const FIXED_EMAIL = ["notice", "sanction", "contest"] as const;

export default async function NotificacoesPage() {
  const t = await getTranslations("notificacoesPreferencias");
  return (
    <div className="flex flex-col gap-6">
      <Suspense
        fallback={
          <SettingsSection title={t("optionalTitle")}>
            <LoadingRegion>
              <FormSkeleton fields={2} />
            </LoadingRegion>
          </SettingsSection>
        }
      >
        <OptionalSection />
      </Suspense>
      <SettingsSection
        title={t("fixedTitle")}
        description={t("fixedDescription")}
      >
        <FixedSettingsRows
          status={t("alwaysOn")}
          items={FIXED.map((key) => ({
            key,
            label: t(`fixed.${key}`),
            hint: t(`fixed.${key}Hint`),
          }))}
        />
      </SettingsSection>
      <Suspense
        fallback={
          <SettingsSection title={t("email.title")}>
            <LoadingRegion>
              <FormSkeleton fields={2} />
            </LoadingRegion>
          </SettingsSection>
        }
      >
        <EmailSection />
      </Suspense>
    </div>
  );
}

async function OptionalSection() {
  const user = await requireUser("/configuracoes/notificacoes");
  const [prefs, t] = await Promise.all([
    loadNotificationPreferences(user),
    getTranslations("notificacoesPreferencias"),
  ]);
  return (
    <SettingsSection
      title={t("optionalTitle")}
      description={t("optionalDescription")}
    >
      <NotificationPreferenceSwitches
        defaults={prefs}
        labels={{
          options: {
            follow_request: {
              label: t("followRequest"),
              hint: t("followRequestHint"),
            },
            new_follower: {
              label: t("newFollower"),
              hint: t("newFollowerHint"),
            },
            follow_accepted: {
              label: t("followAccepted"),
              hint: t("followAcceptedHint"),
            },
            comment_like: {
              label: t("commentLike"),
              hint: t("commentLikeHint"),
            },
            idea_status: {
              label: t("ideaStatus"),
              hint: t("ideaStatusHint"),
            },
          },
          failed: t("failed"),
        }}
      />
    </SettingsSection>
  );
}

async function EmailSection() {
  const user = await requireUser("/configuracoes/notificacoes");
  const [view, t] = await Promise.all([
    loadEmailPreferences(user),
    getTranslations("notificacoesPreferencias"),
  ]);
  return (
    <SettingsSection
      title={t("email.title")}
      description={t(
        view.eligible ? "email.description" : "email.descriptionFixedOnly",
      )}
    >
      {view.hasBirthDate ? null : (
        <BirthDateReminder
          text={t("email.reminder")}
          linkText={t("email.reminderLink")}
          href="/configuracoes/conta"
        />
      )}
      {view.eligible ? (
        <EmailPreferenceSwitches
          // Desligar as novidades pode mudar o outro interruptor: recria a
          // lista quando o servidor devolve valores diferentes.
          key={JSON.stringify(view.values)}
          defaults={view.values}
          labels={{
            options: {
              follow_request: {
                label: t("email.followRequest"),
                hint: t("email.followRequestHint"),
              },
              announcements: {
                label: t("email.announcements"),
                hint: t("email.announcementsHint"),
              },
            },
            failed: t("failed"),
          }}
        />
      ) : null}
      <FixedSettingsRows
        status={t("alwaysOn")}
        items={FIXED_EMAIL.map((key) => ({
          key,
          label: t(`email.fixed.${key}`),
          hint: t(`email.fixed.${key}Hint`),
        }))}
      />
    </SettingsSection>
  );
}
